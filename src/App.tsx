import { useState } from "react";
import "./App.css";
import { TagRenderer } from "../lib/TagRenderer";

const tagRenderer = new TagRenderer({
  tags: [
    { tagName: "code", func: ({ rendered }) => <code>{...rendered}</code> },
    {
      tagName: "bold",
      func: ({ rendered }) => <b>{...rendered}</b>,
      aliases: ["b"],
    },
    {
      tagName: "italics",
      func: ({ rendered }) => <i>{...rendered}</i>,
      aliases: ["i"],
    },
    { tagName: "join", func: ({ rendered }) => rendered.join(", ") },
  ],
});

const demoText = `This is some {@code tag-render-react} {@b demonstration text}.

{@i Test {@join 1|2|3}}`;

function App() {
  const [text, setText] = useState(demoText);

  return (
    <>
      <section id="center">
        <h1>tag-render-react</h1>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          rows={5}
        />
        <p>{tagRenderer.render(text)}</p>
      </section>
    </>
  );
}

export default App;
