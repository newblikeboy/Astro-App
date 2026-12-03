# Guruji PDF text policy

Faladesh source prose and numerology readings come from the seven supplied
Hindi PDFs. Following the user's 3 December correction, the application also
keeps deterministic factual reasons and a chart-specific summary of the
selected actors as internal decision metadata. Following the user's presentation
correction, browser and PDF readers show only the selected source readings,
useful planet/period headings and dates. Role assessments, selection reasons,
summary explanations, owned/related-house lists and routing guides are not
customer prose. These internal reasons are application explanations, not
quotations or new Guruji predictions. No old authored forecasts, invented event claims,
number profiles, remedy prescriptions or translated PDF predictions are used.

## Sources

Unmodified originals are archived in [`2026-11-24/`](2026-11-24/). The
[`manifest.json`](2026-11-24/manifest.json) records filenames, page counts and
SHA-256 hashes. The user's two resupplied PDFs match their 1 November copies
byte for byte. The user additionally authorized the handwritten ascendant role
table on 24 November: `2026-11-01/lagna-whiteboard.jpeg`. Its twelve Hindi lists
are transcribed in `internal/platform/data/guruji-lagna-roles.json` with the
image hash, and exported as JSON/gzip under `output/guruji-bhagyaphal/`.
Charts show these lists using the natal D1 ascendant even while displaying D9,
Moon or other charts. Pisces retains the source label “योगकारक” and includes
Mercury. Empty सम lists remain empty; nodes receive no inferred role.
This table supplies no generated interpretations or cross-factor prose.
The same board's उच्च/नीच columns are transcribed separately in
`internal/platform/data/guruji-graha-signs.json` with its image hash, plus JSON
and gzip exports in `output/guruji-bhagyaphal/`. The overview's natal planet
table matches the recorded D1 sign against these lists. Rahu retains उच्च
2/3 and नीच 8/9; Ketu retains उच्च 8/9 and नीच 2/3. The overview also shows
own sign and the planet's directional natural relationship to its sign lord
(friend, enemy or neutral). `internal/swisseph/data/planet-labels.json` is
shared by the native engine and browser. On 3 December the user confirmed
Guruji's agreement with Phaladeepika 2.35 and authorized its application to both
Rahu and Ketu: Mercury/Venus/Saturn are friends, Mars neutral, and
Sun/Moon/Jupiter enemies. The JSON records that approval and the reference.
These directional node-to-sign-ruler labels appear in the overview, planet
conditions and PDF, alongside the existing board dignity. The seven-planet
friendship/strength tables retain their existing definitions; reverse and
node-to-node relationships are not inferred. Saved presentation copies refresh
node labels without rewriting stored analyses, and pre-update PDF caches render
again on download. Nakshatra lords use the recorded star and Vimshottari cycle.

| PDF | Content |
| --- | --- |
| मूलांक और भाग्यानक फल.pdf | मूलांक and भाग्यांक |
| Rashifal all full life.pdf | Twelve राशि readings |
| लग्न का संपूर्ण फल.pdf | Twelve लग्न readings |
| वारफल और तिथिफल .pdf | Seven वार and sixteen named तिथि readings |
| नक्षत्र में जन्मे लोगों का जीवन रहस्य.pdf | Twenty-seven नक्षत्र readings |
| ग्रहों का फला देश (1).pdf | Positive and negative passages for twelve houses |
| भावफल और उपाय (1).pdf | 108 planet/house passages, introductions, remedies and source tables |

The source omits भाग्यांक 3 and repeats चतुर्दशी. Missing text stays missing;
both repeated articles are retained. Spelling is not corrected. Extraction
spacing between letters and matras is joined; the short PDF's incorrect Unicode
mapping is decoded from its font glyphs. The source wording is not paraphrased.

## Runtime ownership

- `internal/gurujitext/data/catalog.json.gz` is the canonical compressed Hindi
  JSON. `catalog.go` exposes copies of passages with filenames, hashes and pages.
- `internal/platform/source_readings.go` matches recorded Lagna, Moon sign,
  nakshatra, birth Hindu weekday, tithi and planet/house positions. It retains
  both conditional house branches in an immutable reference pool. This pool is
  not the displayed verdict. `source_interpretation.go` selects the applicable
  source ranges and produces the shared browser/PDF decision.
- `internal/numerology` retains arithmetic. Its interpretation text comes only
  from the supplied मूलांक and भाग्यांक articles. Name arithmetic has no generated meaning.
- Browser components and PDFs print original Hindi even when interface labels
  are English. No English translation of the source prose is generated.
- Existing report/purchase storage is not rewritten. Presentation copies exclude
  old authored prose. Legacy cached PDFs without source passages are rendered
  again for download; current source-only cached files keep their normal path.
- Legacy schemas remain solely to decode historical records. The old authored
  interpretation libraries, generators and reader pipeline have been removed.

The exported combined JSON and gzip are also under `output/guruji-bhagyaphal/`.
Numerology reading typography uses lossless paragraph ranges extracted from
the original PDF by `scripts/build-numerology-layout.py`. Reviewed source
headings, subtitles and paragraph boundaries are stored as UTF-16 offsets in
`web/src/data/guruji-numerology-layout.json`. The browser verifies the source
and passage fingerprint before applying them. Original line breaks remain in
the underlying text but reflow visually into justified paragraphs; no words
are rewritten. [`numerology-layout-validation.json`](2026-11-24/numerology-layout-validation.json) records all 17 articles
and their original headings. Faladesh retains the original nine life-area tabs
and continuous reading layout. `scripts/build-source-topic-index.py` verifies
all seven PDFs and indexes exact paragraph offsets under that existing taxonomy
in `web/src/data/guruji-topic-sections.json`. Current presentation follows the
3 December ordering and house-routing rules below. General retains brief
introductions for its five matched birth factors. The original articles' subject
sections appear in their corresponding life-area tabs. Subject/Dasha house readings use qualified excerpts,
never both unconditional opposing house branches together. Source fingerprints
are checked before applying offsets. Excerpts keep original words, headings
and conditions. Chart-derived factual explanations remain internal and are
not printed alongside those verbatim excerpts. The complete canonical
passages and duplicate Chaturdashi records remain intact. The
[`topic-index-validation.json`](2026-11-24/topic-index-validation.json) audit
records all 246 source passages and their lossless reconstruction.
[`catalog-validation.json`](2026-11-24/catalog-validation.json) retains source
coverage, reconstruction checks and the JSON digest.

## Reading order and house/category chart (3 December 2026)

The user supplied the house/category image archived unchanged as
[`2026-12-03/bhav-category-table.jpeg`](2026-12-03/bhav-category-table.jpeg).
Its SHA-256 and selected legible keywords are recorded in
`internal/platform/data/guruji-house-topics.json`. Hindi subject labels are
interface labels, not a verbatim transcription of every Marathi word in the
image. This image controls subject routing; it supplies no new prediction prose.

- General: one original introduction for each matched Lagna, Rashi, Nakshatra,
  Vaar and Tithi article, in that order, with a short factor/key heading. The
  articles' broad multi-subject titles are not customer headings. Numerology
  stays in its existing panel.
- `build-birth-reading-sections.py` routes verified original subject headings
  and their following paragraphs to Personality, Education, Career, Finance,
  Relationships, Family or Wellbeing. Removing the article's own sign/star name
  before heading matching prevents names such as Dhanishtha from implying money;
  भूमिका is not treated as भूमि. General introductions are not duplicated there.
  Summaries spanning subjects, remedies, auspicious ages and unqualified four-pada
  sections remain in the immutable reference pool and are not category readings.
  All 75 articles retain exact UTF-16 ranges in
  `internal/platform/data/guruji-birth-reading-sections.json`; the coverage audit
  is `2026-12-03/birth-reading-validation.json`. Backend `general_readings` and
  topic `birth_readings` are shared by browser and PDF. These natal sections do
  not become current Dasha forecasts. The qualified planet/house rules below
  continue to apply independently to the actual house actors.
- Dasha: matched **Bhavphal aur Upay** passages first, followed by
  **Grahon ka Faladesh**, for saved current Mahadasha/Antardasha rulers.
  Saved nested period dates must validate both current lords. Mahadasha is
  read before Antardasha; both are interpreted with their actual conditions.
- Other subjects use the image-based mapping below. Occupied houses select
  their actual planets. An empty house selects only its own lord's actual natal
  planet/house passage. Other
  planets sharing the lord's house are not substituted. The lookup stops after
  this single step; an absent ruler stays explicitly unavailable.

| Navigation category | Related natal houses |
| --- | --- |
| Personality | 1, 3 |
| Education | 4, 5, 9 |
| Career | 3, 6, 7, 10 |
| Finance | 2, 4, 5, 8, 11, 12 |
| Relationships | 5, 7, 11, 12 |
| Family | 2, 3, 4, 5, 6, 7, 10, 11 |
| Wellbeing | 1, 4, 6, 8, 12 |

`source_house_routes` records the target house, its sign/ruler, occupants,
ruler's house and selected reading house. This basis is internal; browser
and PDF reading pages do not print a routing guide. Presentation copies refresh this metadata without
rewriting saved charts or purchase snapshots. Pre-version cached PDFs are
rendered again on download; current cached files retain their normal path.

## Qualified decision rules and the Darbhanga regression

The reported case is 29 November 1995, 12:35, Darbhanga city
(`geonames-1273491`, Asia/Kolkata), evaluated at 3 December 2026.
It has Aquarius Lagna, Karak Saturn in its own sign with Marak Moon in house 1,
and Karak Mercury combust and below the declared strength requirement in house
10 with Marak Sun and Karak Jupiter. The previous reader printed both opposing
house articles and both strong/weak Mercury hypotheses. That behavior is no
longer the reading contract.

- Guruji's natal role is evaluated independently of sign dignity/friendship.
  Karak supplies a supportive role; Marak supplies an attention role, without
  asserting an event, death or certain harm. Own/exalted/friendly placement
  never converts Marak into Karak. Neutral/unlisted roles stay contextual.
- Combustion, below-required Shadbala, debilitation/enemy sign and known
  opposing-role conjunction/aspect qualify a Karak as mixed. No numerical
  votes, percentages or outcome promises resolve a conflict. Recorded
  Neechabhanga is explained without silently deleting the original dignity.
- `build-reading-sections.py` exports exact UTF-16 ranges for all 108
  planet/house articles. Source section tone and inherited strong/weak/afflicted
  conditions control selection. A known weak/combust Mercury does not receive
  the conditional “बलवान बुध” passage. An unknown condition has no whole-text
  fallback. Relevant subject paragraphs are preferred and repeated actors merge.
- Short “इस समय” house articles belong to validated Dasha only. They are
  selected only for a house whose selected actors agree on one direction.
  Mixed/unlisted houses retain the selected planet passages and no pair of
  contradictory unconditional outcomes. Ordinary life topics remain natal.
- Both clients consume `source_interpretation`; neither browser nor PDF makes
  an independent branch decision. Original passages remain unchanged in the
  reference pool. Saved presentation copies recompute the decision without
  rewriting purchase snapshots; old guest views and PDF caches refresh.

`TestQualifiedDarbhangaReading` exercises the real native calculation, while
`verify-qualified-readings.cjs` checks 48 language/viewport/topic views,
source-word identity, period ordering, Mercury's condition and stale-guest
refresh. Boundary and immutable-snapshot tests cover unavailable conditions
and expired periods.

## Verification

`go test -p 1 ./...`, `go vet -p 1 ./...`, `npm --prefix web run build`,
and `node scripts/code-docs.cjs --check` cover source selection, unchanged
arithmetic, ownership, old-snapshot isolation and build validity. The
source-only browser check exercises Hindi/English interfaces at phone and
desktop widths, exact passage text, missing भाग्यांक 3 and accessibility.

## Mangal audio rules (24 November 2026)

The user's two unmodified WhatsApp recordings are archived in
[`2026-11-24/mangal-audio/`](2026-11-24/mangal-audio/), with SHA-256 hashes.
The source JSON records houses 1, 4, 7, 8 and 12 from Lagna and Moon only.
A Lagna indication is Manglik; Moon-only is partial. No cancellation or
partner exception is supplied in these recordings. ASR candidate text is
retained separately and explicitly marked as machine transcription rather
than a certified verbatim transcript. The runtime JSON is
`internal/swisseph/data/guruji-mangal-rules.json`, with JSON/gzip exports under
`output/guruji-bhagyaphal/`. Native placement checks, matching, Kundli status
labels and new PDF renders use this same rule. Stored source snapshots stay
unchanged; their presentation copies recompute Mangal from the saved chart.

## Mangal parihar text (25 November 2026)

The supplied text is archived in
[`2026-11-25/mangal-parihar/`](2026-11-25/mangal-parihar/), with its original
bytes and SHA-256 manifest. `internal/swisseph/data/guruji-mangal-parihar.json`
contains the complete unchanged text and all 24 numbered Hindi sections.
Minified JSON and gzip exports are under `output/guruji-bhagyaphal/`.

The user approved applying clear rules and leaving ambiguous rules for review.
Explicit cancellations: exalted Mars in Capricorn (4); the five stated natal
house/sign pairs (17); Jupiter's full sign aspect or both Moon and Venus in
the second natal house (the explicit clauses of 24). Source 17 cancels only
the Lagna reference, preserving an independent Moon indication. An existing
base indication is required. Own sign, D9 dignity and conjunction passages
are recorded as mitigating evidence where the text does not unconditionally
cancel. Disputed rules 12/13/18, retrograde/combust claims, undefined strength,
Guna thresholds and node clauses never silently cancel a finding. Partner
balance under rule 1 is separate from either person's natal assessment.

The engine uses its established whole-sign conjunction/aspect convention
(Jupiter 5/7/9; Mercury 7), not an invented orb or a new strength cutoff.
No rule from another text or website is added to fill the unspecified cases.
