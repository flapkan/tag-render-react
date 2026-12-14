# tag-render-react

Renders text, interpreting tags as strings or React components.

## Tag definition

```tsx
const boldTag = {
  tagName: "bold",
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

## Stateful components

Rendered elements are matched by their position in the text. If the text can change while mounted, a component that holds state (such as an input) may lose that state, or pass it to another tag of the same type.

To avoid this, set a `key` on the element returned by the tag function:

```tsx
const inputTag = {
  tagName: "input",
  renderParams: false,
  func: ({ params: [name] }) => <input key={`input-${name}`} name={name} />,
} satisfies TagToRegister;
```

Keys must be unique among sibling elements, so this example does not support using `{@input a}` twice at the same level. Tags without state, such as `bold` above, do not need a key.
