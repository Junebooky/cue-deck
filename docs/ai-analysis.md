# AI-first analysis contract v1

Master Rules live in src/master-rules.mjs. They are independent of the writer-specific formatting profile. Source export embeds analysisRequest, with source hash, master rules version, source IDs, original text/runs, row-level Word table paths, native PDF item coordinates, and full original evidence in the enclosing source artifact, and UTF-16 offsets. Keep the original document for layout verification. PDF font color/bold and reading order remain unverified.

## Two passes
1. Send the analysis request (and original document/layout if authorized) to a future provider. Request cue-deck-analysis-questions; each question has unique id, observed pattern, prompt, 1–5 exampleRowIds, and semantic options including review. Ask only about actual patterns, not each line.
2. User explicitly confirms choices. confirmAnalysisAnswers builds cue-deck-analysis-answers bound to source hash and rule version. Return cue-deck-analysis-result with the exact answer array and assignments for every row in original order.

All artifacts use schemaVersion 1, masterRulesVersion and sourceSha256. A question example displays source text looked up locally, not AI-generated quotes.

Assignments: id, kind (lyric/dialogue/nar/place/direction/heading/blank/review). review requires reason. For lyric/place, parts partition the entire original text using half-open UTF-16 start/end offsets, no gaps or overlaps. Allowed roles: caption (actor for lyric), speaker, marker, whitespace, exclude-review. Non-whitespace exclusions require reasons and remain review-required. Lyric voiceMode is solo/overlap/unresolved. Overlap needs 2–3 distinct actors and remains review-required until alignment is verified. Unknown/duplicate rows, wrong document/version, wrong answer array, OCR classified as text, and broken ranges are rejected. The validator materializes no AI-written subtitle text; the compiler will slice the original by ranges. Text integrity does not guarantee semantic correctness; final human approval and rehearsal remain necessary.

## Scope and next steps
P01–P04 only: master policy, request, questions/answers, result validator and existing export integration. P05–P07 will compile approved source ranges into actual cue frames, validate full cue coverage, support cross-row/table alignment and provide compact exception review. Per-row overlap is not a timing guarantee. No API, upload, provider selection or key UI. Source text is untrusted data, not instructions. No automatic performance activation. The existing manual workflow is retained. Request export is local and does not send a document anywhere.

The request includes a compact machine-readable response contract so a future provider can construct the expected question/result artifacts. Word tablePath indices are zero-based and include merge metadata. PDF pageRef and pdfItems preserve extracted coordinates, not inferred semantics.
