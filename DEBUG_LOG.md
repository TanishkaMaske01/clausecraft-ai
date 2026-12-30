## Source extraction
Opening the supplied DOCX archives with ZipFile.OpenRead failed with a file-in-use exception. Both documents were open elsewhere with incompatible sharing. Opening read-only streams with FileShare.ReadWrite allowed ZipArchive to read document.xml and extract the template and sample.

## Node did not load the configured key
Node 24 with --env-file reported no GEMINI_API_KEY despite a populated first line. A leading UTF-8 byte-order mark prevented recognition of that variable. Removed the mark from .env and .env.example. Verified authentication with a real structured review.

## Intermittent live review failures
Gemini 3.5 Flash completed an initial review but the sample later returned HTTP 502 during a concurrent run. Sequential retries also encountered provider request failures. The original shared error message hid the underlying cause, so a specific upstream cause was not confirmed. Separated provider failures, invalid JSON and invalid checks. Switched to gemini-3.1-flash-lite with low thinking effort and a 75-second request timeout. Two consecutive sequential suites passed all three live scenarios. A mobile browser run also completed both review paths.

## Payment input validation
The placeholder check rejected N/A in the inapplicable payment field. Normalizing payment before validation keeps it out of review and drafting. A regression test covers N/A, blank and commercial terms.
