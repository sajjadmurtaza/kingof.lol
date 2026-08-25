/** Social Callout verification provider interface (X in V2; mock in V1). */

export type SocialCalloutLookup = {
  token: string;
  expectedHandle?: string | null;
};

export type SocialCalloutVerifyResult =
  | { status: "verified"; externalPostId: string; externalUrl: string }
  | { status: "not_found" }
  | { status: "rejected"; reason: string };

export interface SocialVerificationProvider {
  readonly name: string;
  verifyCallout(lookup: SocialCalloutLookup): Promise<SocialCalloutVerifyResult>;
}
