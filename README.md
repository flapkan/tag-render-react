# tag-render-react

Renders text, interpreting tags as strings or React components.

## Tag definition

```ts
const boldTag = {
  tagName: "bold",
  func: ({ params }) => <b>{...params}</b>,
  aliases: ["b"],
};
```

## Renderer creation

```ts
const tagRenderer = new TagRenderer({
  functions: [boldTag],
});
```

## Renderer usage

```ts
const renderedText = tagRenderer.render("{@b Text to display as bold}");
```
