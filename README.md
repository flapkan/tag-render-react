# tag-render-react

Renders text, interpreting tags as strings or React components.

## Tag definition

```tsx
const boldTag = {
  name: "bold",
  func: ({ params }) => <b>{...params}</b>,
  aliases: ["b"],
} satisfies TagToRegister;
```

## Renderer creation

```ts
const tagRenderer = new TagRenderer({
  tags: [boldTag],
});
```

## Renderer usage

```ts
const renderedText = tagRenderer.render("{@b Text to display as bold}");
```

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

Tag functions receive `params` and `normalisedParams` with the escapes removed. `tagString` is the original text, with them kept. `splitByTags` and `splitTag` also return text as written, escapes included.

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
