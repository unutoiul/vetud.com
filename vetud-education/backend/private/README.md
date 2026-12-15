Put the book here as `peptides-explained.pdf`: GET /book/download (the link in the buyer's email) sends it, only for a paid Stripe Checkout Session. This folder is not served publicly.

The repo is public, so `.gitignore` keeps the PDF out of git, and `.railwayignore` lets `railway up` upload it anyway. Deploy from a computer that has the file. To change the book, replace the file here and deploy again. Setting BOOK_DOWNLOAD_URL on Railway sends buyers to that address instead. See src/lib/book.ts.
