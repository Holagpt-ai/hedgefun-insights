/**
 * Runtime provenance: MATCH | MISMATCH | UNKNOWN (never infer live state from Git alone).
 */

const SHA40 = /^[a-f0-9]{40}$/;
const SHA64 = /^[a-f0-9]{64}$/;

function normalizeSha(value) {
  if (value == null) return null;
  const s = String(value).trim().toLowerCase();
  return s.startsWith("sha256:") ? s.slice("sha256:".length) : s;
}

function compareEquality(label, expected, observed) {
  if (expected == null || observed == null) {
    return { ok: null, detail: `${label}: missing expected or observed` };
  }
  const exp = String(expected).trim();
  const obs = String(observed).trim();
  if (exp === obs) return { ok: true, detail: `${label} matches` };
  return { ok: false, detail: `${label} expected ${exp} observed ${obs}` };
}

/**
 * @param {object} component manifest component
 * @param {object} manifest full release intent
 * @param {object|null} attestation append-only attestation or null
 */
export function provenanceRuntimeCheck(component, manifest, attestation) {
  if (component.applicability !== "APPLICABLE") {
    return {
      component_id: component.id,
      status: "NOT_APPLICABLE",
      detail: "no runtime verification for NOT_APPLICABLE component",
    };
  }
  if (!attestation) {
    return {
      component_id: component.id,
      status: "UNKNOWN",
      detail: "no append-only attestation for this component",
    };
  }

  const obs = attestation.observed ?? {};
  const target = component.deployment_target ?? {};
  const checks = [];

  if (component.class === "supabase_edge") {
    const expectedClosure = component.source?.closure?.expected_sha256;
    const submitted = obs.submitted_source_sha256 ?? obs.source_closure_sha256;
    if (submitted && expectedClosure) {
      const c = compareEquality(
        "submitted_source_sha256",
        expectedClosure,
        normalizeSha(submitted),
      );
      checks.push(c);
    }
    if (obs.deploy_state === "blocked" || obs.deploy_state === "undeployed") {
      if (target.expect_deployed === true) {
        checks.push({ ok: false, detail: "deploy_state blocked/undeployed but manifest expects deploy" });
      } else {
        checks.push({ ok: true, detail: `deploy_state=${obs.deploy_state}` });
      }
    }
    if (obs.edge_function_version != null && target.expected_edge_function_version != null) {
      checks.push(
        compareEquality(
          "edge_function_version",
          target.expected_edge_function_version,
          obs.edge_function_version,
        ),
      );
    }
    if (obs.function_name && component.deployment_target?.function_name) {
      checks.push(
        compareEquality("function_name", component.deployment_target.function_name, obs.function_name),
      );
    }
  } else if (component.class === "fly_worker") {
    const intentRelease =
      target.current_release_version ?? target.expected_release_version ?? target.release_version;
    if (intentRelease != null && obs.release_version != null) {
      checks.push(compareEquality("release_version", intentRelease, obs.release_version));
    }
    const intentDigest = target.expected_image_digest ?? target.image_digest;
    if (intentDigest != null && obs.image_digest != null) {
      checks.push(
        compareEquality("image_digest", normalizeSha(intentDigest), normalizeSha(obs.image_digest)),
      );
    }
    const intentImage = target.current_image ?? target.expected_image_ref ?? target.image_ref;
    if (intentImage != null && obs.image_ref != null) {
      checks.push(compareEquality("image_ref", intentImage, obs.image_ref));
    }
    if (obs.github_approved_sha && manifest.github?.main?.approved_sha) {
      checks.push(
        compareEquality("github_approved_sha", manifest.github.main.approved_sha, obs.github_approved_sha),
      );
    }
  } else if (component.class === "vercel_frontend") {
    if (obs.github_commit_sha && manifest.github?.main?.approved_sha) {
      checks.push(
        compareEquality("github_commit_sha", manifest.github.main.approved_sha, obs.github_commit_sha),
      );
    }
    if (obs.vercel_deployment_id && target.vercel_deployment_id) {
      checks.push(
        compareEquality("vercel_deployment_id", target.vercel_deployment_id, obs.vercel_deployment_id),
      );
    }
    checks.push({
      ok: null,
      detail: "Vercel bundle hash parity not required across build environments",
    });
  } else if (component.class === "integration_branch_only") {
    if (obs.integration_commit_sha && manifest.github?.lovable_integration?.commit_sha) {
      checks.push(
        compareEquality(
          "integration_commit_sha",
          manifest.github.lovable_integration.commit_sha,
          obs.integration_commit_sha,
        ),
      );
    }
    if (obs.lovable_editor_sha && target.lovable_editor_sha) {
      checks.push(
        compareEquality("lovable_editor_sha", target.lovable_editor_sha, obs.lovable_editor_sha),
      );
    }
  }

  if (obs.sql_ledger_index != null && target.sql_ledger_index != null) {
    checks.push(compareEquality("sql_ledger_index", target.sql_ledger_index, obs.sql_ledger_index));
  }
  if (obs.applied_migrations_sha256 && target.applied_migrations_sha256) {
    const exp = target.applied_migrations_sha256;
    const got = obs.applied_migrations_sha256;
    if (Array.isArray(exp) && Array.isArray(got)) {
      const expSet = new Set(exp.map(normalizeSha));
      const mismatch = got.some((g) => !expSet.has(normalizeSha(g)));
      checks.push({
        ok: mismatch ? false : true,
        detail: mismatch ? "applied_migrations_sha256 set mismatch" : "applied_migrations_sha256 set match",
      });
    }
  }

  if (obs.independent_evidence === true) {
    return {
      component_id: component.id,
      status: "UNKNOWN",
      detail:
        "independent_evidence attested but platform API verification not available in this workflow",
      attestation_file: attestation.file,
      checks,
    };
  }

  const decisive = checks.filter((c) => c.ok === true || c.ok === false);
  if (!decisive.length) {
    return {
      component_id: component.id,
      status: "UNKNOWN",
      detail: "attestation present without comparable intent/observed fields",
      attestation_file: attestation.file,
      checks,
    };
  }
  const failed = decisive.filter((c) => c.ok === false);
  if (failed.length) {
    return {
      component_id: component.id,
      status: "MISMATCH",
      detail: failed.map((c) => c.detail).join("; "),
      attestation_file: attestation.file,
      checks,
    };
  }
  return {
    component_id: component.id,
    status: "MATCH",
    detail: decisive.map((c) => c.detail).join("; "),
    attestation_file: attestation.file,
    checks,
  };
}

export function provenanceGitIdentityCheck(manifest, attestation) {
  if (!attestation?.observed) {
    return { status: "UNKNOWN", detail: "no attestation for git identity" };
  }
  const obs = attestation.observed;
  const rows = [];
  if (obs.github_main_sha && manifest.github?.main?.approved_sha) {
    rows.push(compareEquality("github_main_sha", manifest.github.main.approved_sha, obs.github_main_sha));
  }
  if (obs.integration_commit_sha && manifest.github?.lovable_integration?.commit_sha) {
    rows.push(
      compareEquality(
        "integration_commit_sha",
        manifest.github.lovable_integration.commit_sha,
        obs.integration_commit_sha,
      ),
    );
  }
  const decisive = rows.filter((r) => r.ok === true || r.ok === false);
  if (!decisive.length) return { status: "UNKNOWN", detail: "no git identity fields in attestation" };
  if (decisive.some((r) => r.ok === false)) {
    return { status: "MISMATCH", detail: decisive.map((r) => r.detail).join("; ") };
  }
  return { status: "MATCH", detail: decisive.map((r) => r.detail).join("; ") };
}

export function isValidSha40(value) {
  return typeof value === "string" && SHA40.test(value);
}

export function isValidSha64(value) {
  return typeof value === "string" && SHA64.test(value);
}