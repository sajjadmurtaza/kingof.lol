import type { SocialVerificationProvider, SocialCalloutVerifyResult } from "./social-provider";

/**
 * V1 mock provider: verifies when FEATURE_X_CALLOUT_LIVE=0.
 * Accepts tokens that start with `ko_callout_` when forceVerify is true,
 * or when the lookup includes `externalPostId` hint via token suffix `#mock`.
 */
export function createMockSocialProvider(options?: {
  forceVerify?: boolean;
}): SocialVerificationProvider {
  const forceVerify = options?.forceVerify ?? true;

  return {
    name: "mock",
    async verifyCallout(lookup): Promise<SocialCalloutVerifyResult> {
      if (!lookup.token.startsWith("ko_callout_")) {
        return { status: "rejected", reason: "invalid_token_shape" };
      }
      if (!forceVerify) {
        return { status: "not_found" };
      }
      return {
        status: "verified",
        externalPostId: `mock_${lookup.token.slice(-8)}`,
        externalUrl: `https://x.com/i/status/mock_${lookup.token.slice(-8)}`,
      };
    },
  };
}
