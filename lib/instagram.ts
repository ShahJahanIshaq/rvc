import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { cached } from "@/lib/cache";
import type { InstagramUser, Reel, ReelStatsResponse, ReelsResponse } from "@/lib/types";

const IG_APP_ID = "936619743392459";
const PROFILE_TTL_MS = 60_000;
const REEL_TTL_MS = 8_000;
const execFileAsync = promisify(execFile);

const mediaNodeSchema = z
  .object({
    id: z.string().optional(),
    shortcode: z.string().optional(),
    display_url: z.string().url().optional(),
    thumbnail_src: z.string().url().optional(),
    thumbnail_resources: z
      .array(
        z.object({
          src: z.string().url(),
        }),
      )
      .optional(),
    is_video: z.boolean().optional(),
    product_type: z.string().optional(),
    video_view_count: z.number().optional(),
    video_play_count: z.number().optional(),
    play_count: z.number().optional(),
    video_duration: z.number().optional(),
    taken_at_timestamp: z.number().optional(),
    edge_media_preview_like: z
      .object({
        count: z.number().optional(),
      })
      .optional(),
    edge_liked_by: z
      .object({
        count: z.number().optional(),
      })
      .optional(),
    edge_media_to_comment: z
      .object({
        count: z.number().optional(),
      })
      .optional(),
    edge_media_to_caption: z
      .object({
        edges: z
          .array(
            z.object({
              node: z.object({
                text: z.string().optional(),
              }),
            }),
          )
          .optional(),
      })
      .optional(),
  })
  .passthrough();

const userSchema = z
  .object({
    id: z.string(),
    username: z.string(),
    full_name: z.string().optional(),
    profile_pic_url: z.string().url().optional(),
    is_private: z.boolean().optional(),
    has_clips: z.boolean().optional(),
    edge_owner_to_timeline_media: z
      .object({
        edges: z.array(z.object({ node: mediaNodeSchema })).optional(),
      })
      .optional(),
    edge_felix_video_timeline: z
      .object({
        edges: z.array(z.object({ node: mediaNodeSchema })).optional(),
      })
      .optional(),
  })
  .passthrough();

const profileSchema = z.object({
  data: z.object({
    user: userSchema.nullable(),
  }),
});

const clipsMediaSchema = z
  .object({
    id: z.string().optional(),
    pk: z.string().optional(),
    code: z.string().optional(),
    image_versions2: z
      .object({
        candidates: z
          .array(
            z.object({
              url: z.string().url(),
            }),
          )
          .optional(),
      })
      .optional(),
    taken_at: z.number().optional(),
    like_count: z.number().optional(),
    comment_count: z.number().optional(),
    play_count: z.number().optional(),
    view_count: z.number().optional(),
    video_duration: z.number().optional(),
    caption: z
      .object({
        text: z.string().optional(),
      })
      .nullable()
      .optional(),
  })
  .passthrough();

const clipsSchema = z.object({
  items: z
    .array(
      z.object({
        media: clipsMediaSchema,
      }),
    )
    .optional(),
});

export class InstagramError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "InstagramError";
  }
}

function profileUrl(username: string) {
  return `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`;
}

function webProfileUrl(username: string) {
  return `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`;
}

function clipsUrl() {
  return "https://www.instagram.com/api/v1/clips/user/";
}

function cookieHeader() {
  const cookies = [
    process.env.IG_COOKIE,
    process.env.IG_SESSION_ID &&
      !process.env.IG_COOKIE?.includes("sessionid=") &&
      `sessionid=${process.env.IG_SESSION_ID}`,
    process.env.IG_DS_USER_ID &&
      !process.env.IG_COOKIE?.includes("ds_user_id=") &&
      `ds_user_id=${process.env.IG_DS_USER_ID}`,
    process.env.IG_CSRFTOKEN &&
      !process.env.IG_COOKIE?.includes("csrftoken=") &&
      `csrftoken=${process.env.IG_CSRFTOKEN}`,
  ].filter(Boolean);

  return cookies.length ? cookies.join("; ") : undefined;
}

function buildHeaders(username: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "*/*",
    "Accept-Language": "en-US,en;q=0.9",
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
    Referer: `https://www.instagram.com/${encodeURIComponent(username)}/`,
    "User-Agent":
      process.env.IG_USER_AGENT ??
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "x-asbd-id": "129477",
    "x-ig-app-id": IG_APP_ID,
    "x-ig-www-claim": "0",
  };

  const cookie = cookieHeader();

  if (cookie) {
    headers.Cookie = cookie;
  }

  if (process.env.IG_CSRFTOKEN) {
    headers["x-csrftoken"] = process.env.IG_CSRFTOKEN;
  }

  return headers;
}

function csrfTokenFromCookie(cookie?: string) {
  return cookie?.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];
}

async function fetchJsonWithCurl(
  url: string,
  headers: Record<string, string>,
  options: { method?: "GET" | "POST"; body?: string } = {},
) {
  const args = [
    "-sS",
    "--compressed",
    "--max-time",
    "20",
  ];

  if (options.method) {
    args.push("-X", options.method);
  }

  args.push(url);

  for (const [key, value] of Object.entries(headers)) {
    args.push("-H", `${key}: ${value}`);
  }

  if (options.body) {
    args.push("--data-raw", options.body);
  }

  args.push("-w", "\n__STATUS__:%{http_code}");

  let stdout: string;

  try {
    const result = await execFileAsync("curl", args, {
      maxBuffer: 8 * 1024 * 1024,
    });
    stdout = result.stdout;
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "unknown";

    console.error("Instagram curl fallback failed", { code });

    if (code === "ENOENT") {
      throw new InstagramError(
        "The production server does not have curl installed. Deploy with the included Dockerfile or install curl on the host.",
        500,
        "curl_missing",
      );
    }

    throw new InstagramError(
      "The production server could not complete the Instagram curl fallback. Check Railway logs.",
      502,
      "curl_failed",
    );
  }

  const marker = "\n__STATUS__:";
  const markerIndex = stdout.lastIndexOf(marker);

  if (markerIndex === -1) {
    throw new InstagramError("Curl returned an unreadable Instagram response.", 502, "curl_invalid");
  }

  const body = stdout.slice(0, markerIndex);
  const status = Number(stdout.slice(markerIndex + marker.length).trim());

  if (status < 200 || status >= 300) {
    throw mapStatus(status);
  }

  try {
    return JSON.parse(body) as unknown;
  } catch {
    console.error("Instagram curl fallback returned non-JSON", {
      status,
      preview: body.slice(0, 120),
    });
    throw new InstagramError("Instagram returned a non-JSON response.", 502, "invalid_json");
  }
}

async function fetchProfilePayload(username: string) {
  const headers = buildHeaders(username);
  const response = await fetch(profileUrl(username), {
    headers,
    cache: "no-store",
  });

  if (response.ok) {
    return response.json() as Promise<unknown>;
  }

  if (response.status === 429) {
    return fetchJsonWithCurl(webProfileUrl(username), headers);
  }

  throw mapStatus(response.status);
}

async function fetchClips(userId: string, username: string) {
  const headers = buildHeaders(username);
  const cookie = cookieHeader();
  const csrfToken = process.env.IG_CSRFTOKEN ?? csrfTokenFromCookie(cookie);

  headers["content-type"] = "application/x-www-form-urlencoded";
  headers.referer = `https://www.instagram.com/${encodeURIComponent(username)}/reels/`;
  headers["x-requested-with"] = "XMLHttpRequest";

  if (csrfToken) {
    headers["x-csrftoken"] = csrfToken;
  }

  const payload = await fetchJsonWithCurl(clipsUrl(), headers, {
    method: "POST",
    body: new URLSearchParams({
      target_user_id: userId,
      page_size: "24",
      include_feed_video: "true",
    }).toString(),
  });
  const parsed = clipsSchema.safeParse(payload);

  if (!parsed.success) {
    return [];
  }

  return parsed.data.items?.map(({ media }) => mapClip(media)).filter((reel) => reel !== null) ?? [];
}

function normalizeUsername(username: string) {
  return username.trim().replace(/^@/, "").toLowerCase();
}

function mapStatus(status: number) {
  if (status === 404) {
    return new InstagramError("That Instagram user could not be found.", 404, "not_found");
  }

  if (status === 401 || status === 403) {
    return new InstagramError(
      "Instagram requires login for this request. Set IG_SESSION_ID in your environment and restart the app.",
      status,
      "login_required",
    );
  }

  if (status === 429) {
    return new InstagramError(
      "Instagram rate limited this server. Add IG_COOKIE from your logged-in browser or wait before trying again.",
      429,
      "rate_limited",
    );
  }

  return new InstagramError("Instagram returned an unexpected response.", 502, "bad_gateway");
}

function bestThumbnail(node: z.infer<typeof mediaNodeSchema>) {
  return (
    node.thumbnail_resources?.at(-1)?.src ??
    node.thumbnail_src ??
    node.display_url ??
    ""
  );
}

function captionText(node: z.infer<typeof mediaNodeSchema>) {
  return node.edge_media_to_caption?.edges?.[0]?.node.text ?? "";
}

function playCount(node: z.infer<typeof mediaNodeSchema>) {
  return node.play_count ?? node.video_play_count ?? node.video_view_count ?? 0;
}

function likeCount(node: z.infer<typeof mediaNodeSchema>) {
  return node.edge_media_preview_like?.count ?? node.edge_liked_by?.count ?? null;
}

function commentCount(node: z.infer<typeof mediaNodeSchema>) {
  return node.edge_media_to_comment?.count ?? 0;
}

function isReelLike(node: z.infer<typeof mediaNodeSchema>) {
  return node.product_type === "clips" || node.is_video === true || playCount(node) > 0;
}

function mapReel(node: z.infer<typeof mediaNodeSchema>): Reel | null {
  const thumbnailUrl = bestThumbnail(node);

  if (!node.id || !node.shortcode || !thumbnailUrl || !isReelLike(node)) {
    return null;
  }

  return {
    id: node.id,
    shortcode: node.shortcode,
    thumbnailUrl,
    displayUrl: node.display_url ?? thumbnailUrl,
    playCount: playCount(node),
    likeCount: likeCount(node),
    commentCount: commentCount(node),
    caption: captionText(node),
    takenAt: node.taken_at_timestamp ?? null,
    durationSec: node.video_duration ?? null,
  };
}

function extractReels(user: z.infer<typeof userSchema>) {
  const allNodes = [
    ...(user.edge_felix_video_timeline?.edges ?? []),
    ...(user.edge_owner_to_timeline_media?.edges ?? []),
  ].map((edge) => edge.node);

  const reelsByShortcode = new Map<string, Reel>();

  for (const node of allNodes) {
    const reel = mapReel(node);

    if (reel) {
      reelsByShortcode.set(reel.shortcode, reel);
    }
  }

  return Array.from(reelsByShortcode.values()).sort((a, b) => {
    return (b.takenAt ?? 0) - (a.takenAt ?? 0);
  });
}

function mapClip(media: z.infer<typeof clipsMediaSchema>): Reel | null {
  const thumbnailUrl = media.image_versions2?.candidates?.[0]?.url;
  const shortcode = media.code;

  if (!media.id || !shortcode || !thumbnailUrl) {
    return null;
  }

  return {
    id: media.id,
    shortcode,
    thumbnailUrl,
    displayUrl: thumbnailUrl,
    playCount: media.play_count ?? media.view_count ?? 0,
    likeCount: media.like_count ?? null,
    commentCount: media.comment_count ?? 0,
    caption: media.caption?.text ?? "",
    takenAt: media.taken_at ?? null,
    durationSec: media.video_duration ?? null,
  };
}

async function loadProfile(username: string): Promise<ReelsResponse> {
  const parsed = profileSchema.safeParse(await fetchProfilePayload(username));

  if (!parsed.success || !parsed.data.data.user) {
    throw new InstagramError("Instagram returned an unreadable profile payload.", 502, "invalid_payload");
  }

  const rawUser = parsed.data.data.user;
  const user: InstagramUser = {
    id: rawUser.id,
    username: rawUser.username,
    fullName: rawUser.full_name ?? rawUser.username,
    avatarUrl: rawUser.profile_pic_url ?? null,
    isPrivate: rawUser.is_private ?? false,
  };

  if (user.isPrivate) {
    throw new InstagramError("This account is private, so public reels are unavailable.", 403, "private");
  }

  const reels = extractReels(rawUser);
  const clips = reels.length || !rawUser.has_clips ? reels : await fetchClips(rawUser.id, username);

  return {
    user,
    reels: clips,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchProfile(username: string, ttlMs = PROFILE_TTL_MS) {
  const normalized = normalizeUsername(username);

  if (!normalized || !/^[a-z0-9._]{1,30}$/.test(normalized)) {
    throw new InstagramError("Enter a valid Instagram username.", 400, "invalid_username");
  }

  return cached(`profile:${normalized}:${ttlMs}`, ttlMs, () => loadProfile(normalized));
}

export async function fetchReelStats(username: string, shortcode: string): Promise<ReelStatsResponse> {
  const normalized = normalizeUsername(username);
  const profile = await fetchProfile(normalized, REEL_TTL_MS);
  const reel = profile.reels.find((item) => item.shortcode === shortcode);

  if (!reel) {
    throw new InstagramError("That reel was not found in the public profile response.", 404, "reel_not_found");
  }

  return {
    reel,
    playCount: reel.playCount,
    likeCount: reel.likeCount,
    commentCount: reel.commentCount,
    fetchedAt: new Date().toISOString(),
  };
}

export function toErrorResponse(error: unknown) {
  if (error instanceof InstagramError) {
    return {
      body: { error: error.message, code: error.code },
      status: error.status,
    };
  }

  return {
    body: { error: "Something went wrong while talking to Instagram.", code: "unknown" },
    status: 500,
  };
}
