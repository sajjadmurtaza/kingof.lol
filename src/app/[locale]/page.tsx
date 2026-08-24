import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BattleArena } from "@/components/battle/battle-arena";
import { JsonLd } from "@/components/json-ld";
import { getLiveBattleHomepage } from "@/domains/battle/queries";
import { hasVisitorVotedCookie, VOTED_COOKIE_NAME } from "@/domains/battle/format";
import {
  buildPageMetadata,
  websiteJsonLd,
  organizationJsonLd,
} from "@/domains/marketing/seo-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "app.meta" });
  return buildPageMetadata({
    title: t("homeTitle"),
    description: t("homeDesc"),
    path: `/${locale}`,
    hreflangPath: "",
    absoluteTitle: true,
  });
}

export const revalidate = 30;

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const tMeta = await getTranslations({ locale, namespace: "app.meta" });
  const t = await getTranslations({ locale, namespace: "app.battle" });

  let battle = null;
  try {
    battle = await getLiveBattleHomepage();
  } catch {
    battle = null;
  }

  const jar = await cookies();
  const votedHeader = jar.get(VOTED_COOKIE_NAME)
    ? `${VOTED_COOKIE_NAME}=${jar.get(VOTED_COOKIE_NAME)!.value}`
    : null;
  const initialRevealed = battle ? hasVisitorVotedCookie(votedHeader, battle.battleId) : false;

  // Serialize dates for the client component
  const battlePayload = battle
    ? {
        ...battle,
        startsAt: battle.startsAt,
        endsAt: battle.endsAt,
        reignStartedAt: battle.reignStartedAt,
      }
    : null;

  return (
    <>
      <JsonLd data={websiteJsonLd(tMeta("websiteDesc"))} />
      <JsonLd data={organizationJsonLd()} />
      <BattleArena
        battle={battlePayload}
        initialRevealed={initialRevealed}
        labels={{
          tagline: t("tagline"),
          freeLine: t("freeLine"),
          live: t("live"),
          whoShouldRule: t("whoShouldRule"),
          voteKing: t("voteKing"),
          voteChallenger: t("voteChallenger"),
          noSignup: t("noSignup"),
          yourVoteCounts: t("yourVoteCounts"),
          validVotes: t("validVotes"),
          dayReign: t("dayReign"),
          defenses: t("defenses"),
          tomorrowTitle: t("tomorrowTitle"),
          tomorrowSubtitle: t("tomorrowSubtitle"),
          choose: t("choose"),
          supportSoon: t("supportSoon"),
          voteFailed: t("voteFailed"),
          alreadyVoted: t("alreadyVoted"),
          emptyTitle: t("emptyTitle"),
          emptyBody: t("emptyBody"),
        }}
      />
    </>
  );
}
