# UMA Parser Inventory and Migration Status

Source: `invaliddavid-uma-8a5edab282632443.txt` (tsuki / Kotatsu fork "uma", GPL-3.0).

Status legend: **Ported** = running in the Node.js backend (server/src/parsers), verified against the live source where possible. **Not ported** = Kotlin original exists but has no server-side TypeScript port yet. Add a port by creating a parser file exporting a `parser` instance — the registry auto-discovers it.

## all (10)

| Parser | Status |
|---|---|
| `Kagane.kt` | **Ported** |
| `MangaDexParser.kt` | **Ported** |
| `MangaDot.kt` | Not ported |
| `MangaFire.kt` | Not ported |
| `MangaPlus.kt` | Not ported |
| `Mangaball.kt` | Not ported |
| `Pixiv.kt` | Not ported |
| `ProjectSuki.kt` | Not ported |
| `Webtoons.kt` | Not ported |
| `XCOMIC.kt` | Not ported |

## all/nsfw (17)

| Parser | Status |
|---|---|
| `AsmHentai.kt` | Not ported |
| `BuonDua.kt` | Not ported |
| `Danbooru.kt` | Not ported |
| `EXHentai.kt` | Not ported |
| `FSIComics.kt` | Not ported |
| `HentaiEnvy.kt` | Not ported |
| `HentaiEra.kt` | Not ported |
| `HentaiFox.kt` | Not ported |
| `HitomiLaParser.kt` | Not ported |
| `IMHentai.kt` | Not ported |
| `Kiutaku.kt` | Not ported |
| `MangaCrazy.kt` | Not ported |
| `Misskon.kt` | Not ported |
| `Multporn.kt` | Not ported |
| `NHentaiParser.kt` | Not ported |
| `NHentaiXXXParser.kt` | Not ported |
| `SexKomik2COM.kt` | Not ported |

## ar (18)

| Parser | Status |
|---|---|
| `Azora.kt` | Not ported |
| `DespairManga.kt` | Not ported |
| `DetectiveConan.kt` | Not ported |
| `EShadow.kt` | Not ported |
| `Hijala.kt` | Not ported |
| `Karh.kt` | Not ported |
| `KawiiManga.kt` | Not ported |
| `LavaScans.kt` | Not ported |
| `Manga3Asq.kt` | Not ported |
| `MangaDar.kt` | Not ported |
| `MangaLionz.kt` | Not ported |
| `MangaTek.kt` | Not ported |
| `Mangalek.kt` | Not ported |
| `ProComic.kt` | Not ported |
| `RocksManga.kt` | Not ported |
| `StellarSaber.kt` | Not ported |
| `SwatManga.kt` | Not ported |
| `TeamXNovel.kt` | Not ported |

## de (1)

| Parser | Status |
|---|---|
| `MangaTube.kt` | Not ported |

## en (52)

| Parser | Status |
|---|---|
| `AnisaScans.kt` | Not ported |
| `AquaReader.kt` | Not ported |
| `ArvenScans.kt` | Not ported |
| `AsmodeusScans.kt` | Not ported |
| `AsuraScan.kt` | **Ported** |
| `AthreaScans.kt` | Not ported |
| `Atsumaru.kt` | Not ported |
| `Batcave.kt` | Not ported |
| `Chikari.kt` | Not ported |
| `DemonicScan.kt` | Not ported |
| `DragonTea.kt` | Not ported |
| `DrakeScans.kt` | Not ported |
| `DynastyScans.kt` | Not ported |
| `EnThunderScans.kt` | Not ported |
| `FlameComics.kt` | Not ported |
| `GenzToons.kt` | Not ported |
| `HiveToons.kt` | Not ported |
| `KingofShojo.kt` | Not ported |
| `LHTranslation.kt` | Not ported |
| `MangaFox.kt` | Not ported |
| `MangaGG.kt` | Not ported |
| `MangaGeko.kt` | Not ported |
| `MangaK.kt` | Not ported |
| `MangaKatana.kt` | Not ported |
| `MangaPill.kt` | **Ported** |
| `MangaTown.kt` | Not ported |
| `Mangago.kt` | Not ported |
| `Mangaread.kt` | Not ported |
| `Mangataro.kt` | Not ported |
| `Manhuaus.kt` | Not ported |
| `ManhwaNex.kt` | Not ported |
| `ManhwaTop.kt` | Not ported |
| `ManhwaZ.kt` | Not ported |
| `Mgread.kt` | Not ported |
| `MistScans.kt` | Not ported |
| `PhiliaScans.kt` | Not ported |
| `QiScans.kt` | Not ported |
| `RavenScans.kt` | Not ported |
| `ReadComicsOnline.kt` | Not ported |
| `RoliaScan.kt` | Not ported |
| `ScansGG.kt` | Not ported |
| `ScytheScans.kt` | Not ported |
| `TimelessToons.kt` | Not ported |
| `TopManhua.kt` | Not ported |
| `VortexScans.kt` | Not ported |
| `VyManga.kt` | Not ported |
| `WebtoonXYZ.kt` | Not ported |
| `WeebCentral.kt` | Not ported |
| `WitchToons.kt` | Not ported |
| `ZinManga.kt` | Not ported |
| `MangaBats.kt` | Not ported |
| `ManganatoGG.kt` | Not ported |

## en/nsfw (24)

| Parser | Status |
|---|---|
| `AllPornComic.kt` | Not ported |
| `ComicLand.kt` | Not ported |
| `HentaiNexus.kt` | Not ported |
| `HentaiRead.kt` | Not ported |
| `HentaiXComic.kt` | Not ported |
| `Hiperdex.kt` | Not ported |
| `MadaraDex.kt` | Not ported |
| `Manga18.kt` | Not ported |
| `Manga18fx.kt` | Not ported |
| `MangaDNA.kt` | Not ported |
| `MangaDistrict.kt` | Not ported |
| `Manhwa18CC.kt` | Not ported |
| `Manhwa18Com.kt` | Not ported |
| `Manhwa210.kt` | Not ported |
| `ManhwaClub.kt` | Not ported |
| `ManhwaRead.kt` | Not ported |
| `Milftoon.kt` | Not ported |
| `NovelCrow.kt` | Not ported |
| `OmegaScan.kt` | **Ported** |
| `TempleScan.kt` | Not ported |
| `ToonHey.kt` | Not ported |
| `ToonTopIO.kt` | Not ported |
| `Toonily.kt` | Not ported |
| `WebtoonScan.kt` | Not ported |

## es (5)

| Parser | Status |
|---|---|
| `LectorManga.kt` | Not ported |
| `Lmtos.kt` | Not ported |
| `MangaOni.kt` | Not ported |
| `OlympusScanlation.kt` | Not ported |
| `ShadowManga.kt` | Not ported |

## es/nsfw (3)

| Parser | Status |
|---|---|
| `Submanhwa.kt` | Not ported |
| `VerComicsPorno.kt` | Not ported |
| `VerMangasPorno.kt` | Not ported |

## fr (8)

| Parser | Status |
|---|---|
| `AnimeSama.kt` | Not ported |
| `Aniverse.kt` | Not ported |
| `MangaScantrad.kt` | Not ported |
| `MangasOriginesFr.kt` | Not ported |
| `PhenixScans.kt` | Not ported |
| `PoseidonScans.kt` | Not ported |
| `RimuScans.kt` | Not ported |
| `SushiScan.kt` | Not ported |

## fr/nsfw (2)

| Parser | Status |
|---|---|
| `HentaiOrigines.kt` | Not ported |
| `OrtegaScans.kt` | Not ported |

## id (23)

| Parser | Status |
|---|---|
| `AinzScans.kt` | Not ported |
| `Alawale.kt` | Not ported |
| `Apkomik.kt` | Not ported |
| `Bacami.kt` | Not ported |
| `CGBUM.kt` | Not ported |
| `CosmicScans.kt` | Not ported |
| `Hatsu.kt` | Not ported |
| `Ikiru.kt` | Not ported |
| `Kiryuu.kt` | Not ported |
| `Komiku.kt` | **Ported** |
| `LumosKomik.kt` | Not ported |
| `MGKomik.kt` | Not ported |
| `ManhwaListID.kt` | Not ported |
| `Mikoroku.kt` | Not ported |
| `ReYume.kt` | Not ported |
| `Shinigami.kt` | Not ported |
| `Siikomik.kt` | Not ported |
| `SoftKomik.kt` | Not ported |
| `TheManga.kt` | Not ported |
| `ThriveMoe.kt` | Not ported |
| `VoraToon.kt` | Not ported |
| `Westmanga.kt` | Not ported |
| `Wurmz.kt` | Not ported |

## id/nsfw (12)

| Parser | Status |
|---|---|
| `BacaKomikpics.kt` | Not ported |
| `DojingNet.kt` | Not ported |
| `DoujinDesu.kt` | **Ported** |
| `Kanzenin.kt` | Not ported |
| `KomikDewasaART.kt` | Not ported |
| `Komiktap.kt` | Not ported |
| `Luvyaa.kt` | Not ported |
| `MangaSusuku.kt` | Not ported |
| `ManhwaDesu.kt` | Not ported |
| `Sasangeyou.kt` | Not ported |
| `SekteDoujin.kt` | Not ported |
| `Yurilab.kt` | Not ported |

## pt (2)

| Parser | Status |
|---|---|
| `HiperToon.kt` | Not ported |
| `Roxinha.kt` | Not ported |

## pt/nsfw (3)

| Parser | Status |
|---|---|
| `HanamiHeaven.kt` | Not ported |
| `LerHentais.kt` | Not ported |
| `NexusToons.kt` | Not ported |

## ru (12)

| Parser | Status |
|---|---|
| `AComics.kt` | Not ported |
| `AstraManga.kt` | Not ported |
| `DesuMe.kt` | Not ported |
| `InkStory.kt` | Not ported |
| `MangaChan.kt` | Not ported |
| `MangaLib.kt` | Not ported |
| `Readmanga.kt` | Not ported |
| `Remanga.kt` | Not ported |
| `SeiManga.kt` | Not ported |
| `SelfManga.kt` | Not ported |
| `Usagi.kt` | Not ported |
| `WaManga.kt` | Not ported |

## ru/nsfw (3)

| Parser | Status |
|---|---|
| `AllHentai.kt` | Not ported |
| `HenChan.kt` | Not ported |
| `YaoiChan.kt` | Not ported |

## vi (2)

| Parser | Status |
|---|---|
| `CuuTruyenParser.kt` | Not ported |
| `TruyenTuoiTho.kt` | Not ported |

## vi/nsfw (1)

| Parser | Status |
|---|---|
| `TruyenTranhDamMyy.kt` | Not ported |

## zh/nsfw (1)

| Parser | Status |
|---|---|
| `Xiutaku.kt` | Not ported |

## Summary

- Total site parsers in dump: 199
- Ported to Node.js backend: 7 (mangadex, mangapill, asurascans, kagane, doujindesu, komiku, omegascans)
- Remaining: 192 not ported

## Shared utilities in the dump

| Utility | Status | Note |
|---|---|---|
| tsuki/util/ChapterNumber.kt | Not ported | Chapter-number parsing was inlined where needed |
| tsuki/util/NextJsData.kt | Not ported | Needed only by Next.js-data sources (not yet ported) |
| tsuki/util/decrypt/* (AES-GCM-SIV, ChaCha20, ECE, SecretStream) | Not ported | Needed only by sources using encrypted payloads (e.g. EXHentai, not yet ported) |
| tsuki/util/protobuf/* | Not ported | Needed only by protobuf-based sources (not yet ported) |
| tsuki/util/PersistentWebView.kt | Android-only | Persistent WebView — no Node.js equivalent; sources needing it cannot be ported faithfully |
| tsuki/util/TurnstileHelper.kt | Not portable | Cloudflare Turnstile requires interactive solving; blocked sources report a clear error instead |
