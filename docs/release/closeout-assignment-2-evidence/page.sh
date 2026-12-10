#!/bin/bash
# one reconciled page. usage: page.sh N AU AI
N=$1; AU=$2; AI=$3; D=/tmp/c2/pages; mkdir -p $D; export DENO_DIR=/tmp/c2/deno; cd /dev-server
S="select (select count(*)::text||' ready='||count(*) filter (where distribution_status='ready')::text||' fp='||md5(string_agg(id::text||distribution_status||updated_at::text, '|' order by id)) from catalyst_intel_events)||' | intel_public='||(select count(*)::text||' fp='||md5(string_agg(dedupe_key||updated_at::text,'|' order by dedupe_key)) from catalyst_events where dedupe_key like 'intel:v1:%')||' | provider_rows='||(select count(*) from catalyst_events where provider='catalyst_intelligence')"
psql -At -F '|' -c "select id, to_char(updated_at at time zone 'utc','YYYY-MM-DD\"T\"HH24:MI:SS.US'), event_type, distribution_status from catalyst_intel_events where (updated_at,id) > ('$AU'::timestamptz,'$AI'::uuid) order by updated_at, id limit 25" > $D/p$N-inventory.txt
psql -At -c "$S" > $D/p$N-before.txt
date -u +%FT%TZ > $D/p$N-start.txt
CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED=true CATALYST_INTEL_DISTRIBUTION_READINESS_PERSIST_ENABLED=true CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED=true CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED=true INTEL_DISTRIBUTION_BACKLOG_LIMIT=25 INTEL_DISTRIBUTION_BACKLOG_AFTER_UPDATED_AT="$AU" INTEL_DISTRIBUTION_BACKLOG_AFTER_ID="$AI" \
  deno run --no-lock --allow-env --allow-net scripts/catalyst/run-intel-distribution-backlog.ts > $D/p$N-result.json 2> $D/p$N.err
echo "exit $?" > $D/p$N-exit.txt; date -u +%FT%TZ > $D/p$N-end.txt
pgrep -x deno >/dev/null && echo "PROCESS STILL RUNNING" >> $D/p$N-exit.txt
psql -At -c "$S" > $D/p$N-after.txt
python3 - $N "$AU" "$AI" <<'PY'
import json,sys
N,AU,AI=sys.argv[1:]; D='/tmp/c2/pages/'
inv=[l.strip().split('|') for l in open(D+f'p{N}-inventory.txt') if l.strip()]
prev={r['id']:r for r in json.load(open('/tmp/c2/preview-250.json'))}
r=json.load(open(D+f'p{N}-result.json')); d=r.get('distribution') or {}; rd=d.get('readiness') or {}
codes={}
for x in rd.get('rejections',[]): codes[x['code']]=codes.get(x['code'],0)+1
rej_ids={x['eventId'] for x in rd.get('rejections',[])}
c=r.get('continuation') or {}
norm=lambda s:s.replace('+00:00','').replace('Z','')
fails=[]
def chk(name,ok):
    if not ok: fails.append(name)
chk('exit', open(D+f'p{N}-exit.txt').read().strip()=='exit 0')
chk('stop_reason', r.get('stop_reason') in ('limit_reached','page_complete'))
chk('processed', r.get('processed')==len(inv))
chk('auth', r.get('readiness_persist_authorized') is True and r.get('public_writes_authorized') is True and d.get('mode')=='write')
chk('all_candidates_accounted', rej_ids=={i[0] for i in inv} and rd.get('evaluated')==len(inv))
chk('matches_preview', all(i[0] in prev and prev[i[0]]['prov']=='sec_derived' for i in inv))
chk('no_promotions', rd.get('promoted')==0)
chk('no_writes', d.get('upserted')==0 and d.get('eligible')==0 and d.get('projected')==0 and d.get('duplicate')==0 and not d.get('skipped_collision'))
chk('no_retry', not d.get('retry_event_ids'))
chk('cursor', c.get('afterId')==inv[-1][0] and norm(c.get('afterUpdatedAt',''))==inv[-1][1])
chk('state_unchanged', open(D+f'p{N}-before.txt').read()==open(D+f'p{N}-after.txt').read())
summ={'page':int(N),'cursor_in':[AU,AI],'start':open(D+f'p{N}-start.txt').read().strip(),'end':open(D+f'p{N}-end.txt').read().strip(),'stop_reason':r.get('stop_reason'),'processed':r.get('processed'),'evaluated':rd.get('evaluated'),'promoted':rd.get('promoted'),'rejected':rd.get('rejected'),'reject_codes':codes,'eligible':d.get('eligible'),'projected':d.get('projected'),'upserted':d.get('upserted'),'duplicate':d.get('duplicate'),'skipped_collision':d.get('skipped_collision'),'dist_keys':sorted(d.keys()),'cursor_out':[c.get('afterUpdatedAt'),c.get('afterId')],'intel_types':{t:sum(1 for i in inv if i[2]==t) for t in {i[2] for i in inv}},'state_after':open(D+f'p{N}-after.txt').read().strip(),'failed_checks':fails}
json.dump(summ,open(D+f'p{N}-summary.json','w'),indent=1); print(json.dumps(summ))
open(D+f'p{N}-next','w').write((c.get('afterUpdatedAt') or '')+'\n'+(c.get('afterId') or ''))
sys.exit(1 if fails else 0)
PY
