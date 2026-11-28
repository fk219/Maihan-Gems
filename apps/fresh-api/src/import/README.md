# Fresh API import modules

The first-load CLI is `../import-vendors.ts`. When a second feed adapter is
added, split it into this directory following
`technical_design/44_VENDOR_IMPORT_AND_MEDIA_OPERATIONS.md`:

```text
types.ts        feed contract + normalised record
vocabulary.ts   variety / colour / origin / shape / clarity / treatment maps
codes.ts        semantic-code minting and slug rules
catalogue.ts    gemstone / set / ready-made inserts
set.ts          product_set_members
media.ts        R2 + ImageKit ingest
report.ts       counts, gates and failure report
```

Rules:

- one transaction per batch; any gate failure rolls everything back;
- the raw source record stays in `vendor_submissions.payload`;
- media is attached after the catalogue row exists;
- no feed-specific fork of the vocabulary or code modules.
