# MPlace Videos • redesign record

Baseline inspected before implementation on brnc at 6a4d347f2799154f2f9417590707c54231426d57. Scope is the React web client and standalone web uploader. Android TV is a separate native client.

## Existing route and capability inventory

- / includes category links, sorting, search query, saved library offline and downloads dialog. /dashboard redirects here and /offline opens downloads.
- /blinks includes For You, Explore, vertical snap, horizontal mode gestures, sound, likes, downloads and owner actions. /sparks, /limitstart and /shorts redirect here. /slims is standalone mobile playback.
- /video/:id includes provider playback, preroll, offline player, creator, like, share, download, owner deletion and recommendations. /content/:id presents lessons, videos and tap challenges.
- /u/:username and /channel/:profileId share profile information, post counts and separate video and Blink grids.
- /auth provides login, signup and Google. Protected /profile manages identity and content, /settings explains playback, /verification starts age checks, /upload checks creator eligibility and handles files and URLs.
- /editor provides local editing and export. /soundboard embeds Myinstants.
- Protected /moderation includes role checks, queue filters, post actions, reports and strikes. /ads-admin manages ads. AdminPage is unmounted. uploader.html is a separate source entry. Unknown routes redirect home.

## Reference review and design decisions

- [YouTube](https://www.youtube.com/) separates global query from scoped browsing. Keep search accessible while category, order and density change independently. Use a narrower related list on watch pages.
- [TikTok](https://support.tiktok.com/en/getting-started/for-you) keeps one focal item per viewport. Preserve snapping and expose feed modes directly. [Instagram](https://about.instagram.com/features) separates profile identity from format browsing. Use the same avatar and handle conventions across grids.
- [Vimeo](https://vimeo.com/) groups creation and editing separately from hosting. Group tools in navigation and keep source selection distinct from editing and publishing.
- [Netflix](https://www.netflix.com/) groups titles into browsable rows. Give vertical content a separate rail without sacrificing the first row of full videos.
- [JS Ventures](https://jsventures.me/) uses concise navigation, a skip link and small contextual labels. Apply those hierarchy cues to the library and creator tools.

Public site markup and help material supplemented familiar product patterns. TikTok returned a waiting page and Instagram's main page was script-driven. No signed-in competitor flows were tested.

The visual language pairs a folded play mark with warm coral actions, charcoal surfaces and compact Inter typography. Artwork should come from the provider. Missing artwork uses geometric vector patterns, with no substitute photography or invented metadata.
