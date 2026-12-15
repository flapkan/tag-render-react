# tag-render-react

Renders text containing tags, such as `{@b bold}`, as strings or React components. Tags are defined in your code, so text from users use formatting and components without containing any HTML or JSX.

## Installation

```sh
pnpm add @flapkan/tag-render-react
```

React 19 is a peer dependency, so your project needs `react` installed too.

## Quick start

Define a tag, create a renderer with it, then render text:

```tsx
const boldTag = {
  name: "bold",
  func: ({ params }) => <b>{...params}</b>,
  aliases: ["b"],
} satisfies TagToRegister;

const tagRenderer = new TagRenderer({ tags: [boldTag] });

const rendered = tagRenderer.render("Some {@b bold} text");
```

`render` returns a string when the result is only text, and a React element otherwise. Either can be used as a child in JSX:

```tsx
<p>{tagRenderer.render(text)}</p>
```

## Writing tags

A tag has a `name`, a `func` that renders it, and optionally `aliases`, other names it can be called by. In text, a tag is written as `{@name params}`.

Names and aliases may contain only letters, digits, `-` and `_`. A tag with an invalid or duplicate name isn't registered, and an error is logged. An alias with an invalid or duplicate name is skipped with a warning, and its tag is still registered.

### What a tag function receives

Tag functions receive one object, a `TagContext`:

| Field              | Contents                                               |
| ------------------ | ------------------------------------------------------ |
| `name`             | The name as written in the text, which may be an alias |
| `params`           | The rendered params (see [Params](#params))            |
| `normalisedParams` | The params lowercased, trimmed and without accents     |
| `rawTag`           | The tag's original text, such as `{@b bold}`           |

For example, `{@show a|b|c}` gives the `show` tag:

```ts
{
  name: "show",
  params: ["a", "b", "c"],
  normalisedParams: ["a", "b", "c"],
  rawTag: "{@show a|b|c}",
}
```

### What a tag function returns

A tag function returns a string or a React element, which takes the tag's place in the output. If it returns `undefined`, the tag's original text is shown instead, so a tag can decline to render params it doesn't understand.

## Params

Everything after the first space following the name is the tag's params, separated by `|`:

| Text               | `params`                            |
| ------------------ | ----------------------------------- |
| `{@show a\|b\|c}`  | `["a", "b", "c"]`                   |
| `{@show  a \| b }` | `[" a ", " b "]` (spaces are kept)  |
| `{@show \|a}`      | `["", "a"]` (empty params are kept) |
| `{@show}`          | `[]`                                |

Params can span more than one line, but the name must be on the same line as the opening `{@`.

### Nesting tags

Tags can be used inside params. They're rendered first, and the result is passed to the outer tag. With `bold` and an `upper` tag that uppercases its params:

```ts
tagRenderer.render("{@b Hello {@upper world}}");
// <b>Hello WORLD</b>
```

Each param is always one value, so a param's position never depends on what it contains:

- A param that is only text, or renders only to text, is a string: `Hello {@upper world}` gives `"Hello WORLD"`.
- A param that renders to one element is that element.
- A param that mixes text and elements is one Fragment: `Go {@b now}` gives `<>Go <b>now</b></>`.

So a tag can rely on positions, even when params contain other tags:

```tsx
const linkTag = {
  name: "link",
  func: ({ params: [text, url] }) => (
    <a href={typeof url === "string" ? url : undefined}>{text}</a>
  ),
} satisfies TagToRegister;

tagRenderer.render("{@link Go {@b now}|/next}");
// <a href="/next">Go <b>now</b></a>
```

Elements in `params` get their position as a `key`, so spreading params as children (`<b>{...params}</b>`) doesn't cause React key warnings. A key set by the inner tag's function is kept.

### Normalised params

`normalisedParams` makes params easier to compare: each is lowercased, trimmed and has its accents removed. For `{@dessert  Crème Brûlée |ÀBC}`, `params` is `[" Crème Brûlée ", "ÀBC"]` and `normalisedParams` is `["creme brulee", "abc"]`.

A param that is a React element can't be normalised, so it's replaced by the exported `NORMALISED_REACT_ELEMENT_STRING` placeholder. The placeholder is uppercase, so it can never equal normalised text.

### Unrendered params

Set `renderParams: false` to receive params as plain strings, without rendering the tags inside them:

```tsx
const unrenderedTag = {
  name: "unrendered",
  renderParams: false,
  func: ({ params }) => params.join(" / "),
} satisfies TagToRegister;

tagRenderer.render("{@unrendered {@upper x}|y}");
// "{@upper x} / y"
```

This is useful when a param is data rather than text to display, such as a name or an ID. Escapes are still removed (see [Escaping](#escaping)).

## Unknown tags

A tag whose name isn't registered is shown as its original text: `{@missing x}` renders as `{@missing x}`.

To handle unknown tags yourself, pass a `fallbackFunction`. It receives the same `TagContext` as a tag function, and its `name` field says which tag was used:

```ts
const tagRenderer = new TagRenderer({
  tags: [boldTag],
  fallbackFunction: ({ name }) =>
    name === "date" ? new Date().toLocaleDateString() : undefined,
});
```

As with tag functions, returning `undefined` shows the tag's original text.

## Mistakes in the text

Text that isn't a valid tag is shown as written, and never throws:

- **Invalid names,** such as `{@b.x}` or `{@ x}`, aren't tags, so they're plain text.
- **Unclosed tags,** such as `{@b x` with no closing `}`, are shown as text, and a warning is logged. Tags after an unclosed tag still render.
- **Stray braces** outside tags, such as `a } b` or `set { then`, are plain text.

## Custom syntax

Tags are written as `{@name param|param}` by default, with `\` as the escape character. Any of these five characters can be changed, and those left out keep their defaults:

```ts
const tagRenderer = new TagRenderer({
  tags: [boldTag],
  syntax: {
    openingTagCharacter: "[",
    tagStartCharacter: "#",
    closingTagCharacter: "]",
    paramDelimiterCharacter: ";",
    escapeCharacter: "~",
  },
});

tagRenderer.render("[#b Text to display as bold]");
```

Each must be a single character that isn't whitespace, and all five must be different. Characters made of two UTF-16 code units, such as most emoji, aren't supported. The constructor throws an error if these rules are broken.

## Escaping

To write a syntax character as text, put a backslash before it:

- `\{` shows `{`
- `\}` shows `}`
- `\|` shows `|`, and inside a tag it doesn't start a new param
- `\\` shows `\`

```ts
tagRenderer.render(String.raw`Write \{@b text} for bold, or {@b a\|b}`);
// "Write {@b text} for bold, or " followed by <b>a|b</b>
```

A backslash before any other character is shown as written, so text such as `C:\Users` is unaffected. Plain braces that are balanced inside a tag don't need escaping: `{@code if (x) { y }}` is one tag.

With a custom `escapeCharacter`, use that in place of the backslash. In a JavaScript string, a backslash must itself be doubled (`"\\{"`), or use `String.raw` as above.

Tag functions receive `params` and `normalisedParams` with the escapes removed. `rawTag` is the tag as written, with them kept. `splitByTags` and `splitTag` also return text as written, escapes included.

## Stateful components

Rendered elements are matched by their position in the text. If the text can change while mounted, a component that holds state (such as an input) may lose that state, or pass it to another tag of the same type.

To avoid this, set a `key` on the element returned by the tag function:

```tsx
const inputTag = {
  name: "input",
  renderParams: false,
  func: ({ params: [name] }) => <input key={`input-${name}`} name={name} />,
} satisfies TagToRegister;
```

Keys must be unique among sibling elements, so this example does not support using `{@input a}` twice at the same level. Tags without state, such as `bold` above, do not need a key.
