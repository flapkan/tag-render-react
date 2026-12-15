import { useState } from "react";
import "./App.css";
import { TagRenderer } from "../lib/TagRenderer";

const tagRenderer = new TagRenderer({
  tags: [
    { name: "code", func: ({ params }) => <code>{...params}</code> },
    {
      name: "bold",
      func: ({ params }) => <b>{...params}</b>,
      aliases: ["b"],
    },
    {
      name: "italics",
      func: ({ params }) => <i>{...params}</i>,
      aliases: ["i"],
    },
    { name: "join", func: ({ params }) => params.join(", ") },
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
