# Notes for Claude

## TikTok Direct Post compliance – do not remove

TikTok reviewers check these. Removing or changing them can get the app's posting access revoked. **Ask Brit before changing any of them.**

Guidelines: https://developers.tiktok.com/docs/en/content-sharing-guidelines#direct_post_api_-_developer_guidelines

Where things live: the TikTok panel is in `app.html` (HTML id `tt-panel`; JS section "TikTok post settings": `ttLoadCreator`, `ttValidate`, `ttPlatformOptions`, and so on). The server side is in `supabase/functions/_shared/tiktok.ts` (`publishToTikTokFull`), plus the edge functions `tiktok-creator-info` and `tiktok-post-status`.

Required behavior:

1. **Creator info.** The creator's nickname is shown (`ttLoadCreator`, edge function `tiktok-creator-info`). If TikTok says the creator can't post right now, show "try again later" and keep Publish blocked (`TT_CANT_POST_CODES`, `ttValidate`). Don't tell them to reconnect for that.
2. **Video length.** Check it against `max_video_post_duration_sec` in the browser (`ttValidate`) and on the server (`checkVideoDuration` in `tiktok.ts`, called from `publishToTikTokFull`).
3. **Title.** A separate, editable Title field (`#tt-title`, `ttPrefillTitle`). It is sent as the TikTok title (`ttPlatformOptions` → `opts.title` in `tiktok.ts`), not just the caption.
4. **Privacy dropdown.** Built only from `privacy_level_options`, with no default selected (`ttFillPrivacy`).
5. **Comment / Duet / Stitch.** Unchecked by default. Greyed out and disabled when the creator turned them off in `creator_info` (`ttApplyCreatorLimits`). Photo posts show only Comment.
6. **Commercial content disclosure.** A toggle (`#tt-disclose`), off by default, with "Your brand" and "Branded content" checkboxes. The label is TikTok's exact wording: "Your photo/video will be labeled as 'Promotional content'" or "'Paid partnership'" (`#tt-label-note`, `ttValidate`). Publish is blocked if the toggle is on and nothing is checked.
7. **Hover texts (exact).**
   - "You need to indicate if your content promotes yourself, a third party, or both." (`TT_DISCLOSE_HINT`, on Publish)
   - "Branded content visibility cannot be set to private." (`TT_BRANDED_PRIVATE_HINT`, on the privacy dropdown / "Only me" option plus a visible note)
8. **Branded content can't be private.** The "Only me" option is disabled when Branded content is checked (`ttValidate`), and the server refuses it too (`publishToTikTokFull`).
9. **Consent line.** "By posting, you agree to TikTok's Music Usage Confirmation", switching to "Branded Content Policy and Music Usage Confirmation" when Branded content is checked (`#tt-consent`, `ttValidate`).
10. **Preview and no watermark.** The post is previewed (`ttRenderPreview`). Never add a watermark, logo, or preset text or hashtags to TikTok posts.
11. **Consent before upload.** Nothing uploads until the user confirms (`publishNow` confirm dialog).
12. **Processing notice.** "It may take a few minutes for TikTok to process the post" stays in the panel.
13. **Status follow-up.** The `publish_id` and status are saved on the draft (`platform_options.tiktok_publish`, via `recordTikTokPublish`). The status is polled with backoff in the publish request (`pollStatus`) and afterwards through `tiktok-post-status` (`ttWatchStatus`, `ttCheckDraft`).
14. **Scheduling.** TikTok scheduling is off until the audit passes. The flag is `TT_ALLOW_SCHEDULE` in `app.html` (`ttApplyScheduleGate`, `schedulePost`). Other platforms can still be scheduled. Don't flip the flag without Brit. The same goes for `TT_AUDITED`.

Don't put the TikTok client secret or any other secret in this public repo.
