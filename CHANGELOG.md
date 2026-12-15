# Changelog

## 2.0.0

Changes since 1.1.2.

### Breaking changes

- **Tags are registered with `name` instead of `tagName`.** A tag without a `name` isn't registered, and an error is logged. The error mentions the rename when the tag still has `tagName`.
- **Each param is now exactly one value.** A param that mixes text and elements, such as `Go {@b now}`, is passed as one Fragment instead of as separate pieces, so later params keep their positions. `normalisedParams` has one entry for it. Spreading params as children (`<b>{...params}</b>`) works as before, but tag functions that inspected or joined the separate pieces need updating.
- **The `SplitTag` type is removed.** `splitByTags` and `splitTag` now return `TagContext<string>`, which has the same fields except that `tagString` is renamed `rawTag`. Replace `SplitTag` with `TagContext<string>`.
- **The `SplitStringWithBraceDepth` type is no longer exported.** It was the parser's internal working state, not something to use from outside the library.
- **React is a peer dependency.** Your project needs `react` 19 installed. `react-dom` and `nanoid` are no longer installed with this package.
- **Tag names are checked.** Names and aliases may contain only letters, digits, `-` and `_`, and a name must be followed by a space, the closing `}` or the end of the text.
  - Text such as `{@example.com}`, `{@ x}` or `{@}` is now plain text, and the fallback function is no longer called for it.
  - A name broken across lines is no longer a tag, although params can still span lines.
  - Registering a tag with an invalid name is refused with an error. An invalid alias is skipped with a warning, and its tag is still registered.
- **A duplicate tag name logs an error** instead of a warning. A clashing alias still logs a warning.
- **A backslash before `{`, `}`, `|` or another backslash is now an escape** (see [Escaping](README.md#escaping)). Existing text with a backslash in those places changes meaning. Other backslashes are shown as written.
  - Tag functions receive `params` and `normalisedParams` with the escapes removed. `splitByTags` and `splitTag` return text as written, escapes included, so their `params` and `normalisedParams` keep them.
- **Unclosed tags are shown as text.** Before, an unclosed tag could hide every tag after it, or take the closing brace of a later tag. Now its text is shown as written, tags after it still render, and a warning names it and suggests escaping.
  - `{@b { x}` changes from bold to plain text with a warning. Write `{@b \{ x}` for a literal brace.
  - A tag name at the very end of the text, such as `{@b`, counts as unclosed.
  - The warning text changed from "Unclosed braces".
- **An empty first param is kept.** `{@show |a}` gives the params `["", "a"]` instead of `["a"]`.
- **`NORMALISED_REACT_ELEMENT_STRING` has a new value,** `"[ NORMALISED REACT ELEMENT ]"`. Code that compares against the constant is unaffected, but code that compares against the old text needs updating.
- **Tag functions receive more context.** As well as `params` and `normalisedParams`, they get `name` and `rawTag` (see Added). Existing tag functions keep working, but tests that check a tag function's exact arguments need the two new fields.

### Added

- **A `syntax` option** to change the characters used to write tags: `openingTagCharacter`, `tagStartCharacter`, `closingTagCharacter`, `paramDelimiterCharacter` and `escapeCharacter`. Each must be one character that isn't whitespace, and all must be different. The constructor throws an error otherwise. Characters made of two UTF-16 code units, such as most emoji, aren't supported.
- **Escaping:** `\{`, `\}`, `\|` and `\\`, with the escape character configurable through `syntax`.
- **`name` and `rawTag` in every tag function's argument.** `name` is the name as written, which may be an alias, so the fallback function can tell which unknown tag it's handling. `rawTag` is the tag's original text, including its braces and any escapes.
- **New exports:** the `TagContext`, `TagSyntax` and `TagRendererConfig` types, and the `DEFAULT_TAG_SYNTAX` and `TAG_NAME_PATTERN` constants. `TAG_NAME_PATTERN` is the regex source for a valid tag name, without `^` or `$` anchors.

### Fixed

- **Elements are no longer remounted on every render.** 1.1.2 gave each rendered element a new random key every time, so components lost their state. Elements are now matched by position (see [Stateful components](README.md#stateful-components)).
- **No more React key warnings for nested tags,** such as `{@b a {@b x}}`, when a tag function spreads params as children, as in `<b>{...params}</b>`. Element params get their position as a key, unless the tag function set one.
- **Stray braces outside tags no longer stop tags rendering.** `oops } then {@b x}` renders the bold text.
- **`splitByTags` no longer returns an empty string between adjacent tags.** `{@b x}{@b y}` splits into two tags, not tag, `""`, tag.
