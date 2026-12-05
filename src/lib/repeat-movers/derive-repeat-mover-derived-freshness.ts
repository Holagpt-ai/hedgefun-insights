import { deriveRepeatMoverProfileFreshness } from "@/lib/radar/radar-repeat-mover-freshness";
import type { RadarRepeatMoverProfileFreshnessState } from "@/lib/radar/radar-repeat-movers-types";
import type { RepeatMoverProfileSnapshot } from "@/types/repeat-mover";

export type RepeatMoverDerivedArtifactState =
  | "fresh"
  | "stale_profile"
  | "derived_refresh_pending"
  | "stale_episode_data"
  | "incomplete_coverage"
  | "no_qualifying_episodes"
  | "temporarily_unavailable"
  | "profile_missing";

export interface RepeatMoverDerivedFreshness {
  profileFreshness: RadarRepeatMoverProfileFreshnessState;
  derivedState: RepeatMoverDerivedArtifactState;
  disclosure: string | null;
}

function episodeCoverageGap(profile: RepeatMoverProfileSnapshot): boolean {
  const sourceEpisodes = profile.sourceEpisodeCount;
  const episodeCount = profile.episodeCount;
  if (sourceEpisodes == null || episodeCount == null) return false;
  return sourceEpisodes > episodeCount;
}

function forwardOutcomePending(profile: RepeatMoverProfileSnapshot): boolean {
  const episodes = profile.episodeCount;
  const withD1 = profile.episodesWithD1Outcome;
  if (episodes == null || episodes === 0) return false;
  if (withD1 == null) return true;
  return withD1 < episodes;
}

/**
 * Connects behavior-profile, episode, and forward-outcome freshness for Repeat Movers.
 * Never fabricates counts or probabilities.
 */
export function deriveRepeatMoverDerivedFreshness(input: {
  profile: RepeatMoverProfileSnapshot;
  nowMs: number;
  dataLoadFailed?: boolean;
}): RepeatMoverDerivedFreshness {
  if (input.dataLoadFailed) {
    return {
      profileFreshness: "UNKNOWN",
      derivedState: "temporarily_unavailable",
      disclosure: "Historical evidence could not be loaded for this symbol.",
    };
  }

  if (!input.profile.profileAvailable) {
    return {
      profileFreshness: "UNKNOWN",
      derivedState: "profile_missing",
      disclosure: "No verified behavior profile is stored for this symbol.",
    };
  }

  const profileFreshness = deriveRepeatMoverProfileFreshness({
    profile: input.profile,
    nowMs: input.nowMs,
  });

  if (profileFreshness === "STALE") {
    return {
      profileFreshness,
      derivedState: "stale_profile",
      disclosure: "Behavior profile is older than the freshness window or source coverage.",
    };
  }

  if (episodeCoverageGap(input.profile)) {
    return {
      profileFreshness,
      derivedState: "incomplete_coverage",
      disclosure: "Episode coverage does not yet match stored daily history.",
    };
  }

  if (forwardOutcomePending(input.profile)) {
    return {
      profileFreshness,
      derivedState: "derived_refresh_pending",
      disclosure: "Forward-outcome derived fields are not yet complete for all episodes.",
    };
  }

  const episodes = input.profile.episodeCount ?? 0;
  if (episodes === 0) {
    return {
      profileFreshness,
      derivedState: "no_qualifying_episodes",
      disclosure: "Historical daily data exists but no qualifying behavior episodes were recorded.",
    };
  }

  const latestEpisode = input.profile.latestEpisodeDateUsed;
  const historyEnd = input.profile.historyEndDate;
  if (latestEpisode && historyEnd && latestEpisode < historyEnd) {
    return {
      profileFreshness,
      derivedState: "stale_episode_data",
      disclosure: "Episode reconstruction lags the latest stored daily session.",
    };
  }

  return {
    profileFreshness,
    derivedState: "fresh",
    disclosure: null,
  };
}