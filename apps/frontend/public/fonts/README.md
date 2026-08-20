# Jean-Luc — licence notice

**These files must not be published outside the organisation.**

Jean-Luc is free of charge but not open source. The licence
([full text](JeanLuc-Licence.pdf), also at <http://www.carvalho-bernau.com/jlg/>)
states plainly:

> Please, do not distribute the fonts to people outside of your organization
> under any circumstances. That means putting them for download on a server that
> is accessible from outside your organisation, file sharing, uploading […]
> you are not granted the right to offer the fonts for download yourself.

What this means in practice:

- **This repository must stay private.** A public repo containing these files is
  exactly the prohibited case. If the project is ever made public, delete this
  directory from the repo, add `/public/fonts` to `.gitignore`, and replace it
  with instructions to download the fonts from the foundry.
- **Serving the `.woff` via `@font-face` is fine** — the licence permits web
  embedding with the `.woff`, `.eot` and `.svg` files the foundry supplies.
- **Do not convert to `.woff2`.** Conversion counts as modification, which the
  licence prohibits. That is why only `.woff` is used here.
- The required attribution comment sits directly under the `@font-face` block in
  `src/styles/tokens.css`. Keep it there.
- The credit line appears in the product colophon at `/settings`.

Typeface(s): Jean-Luc by Atelier Carvalho Bernau, http://carvalho-bernau.com
