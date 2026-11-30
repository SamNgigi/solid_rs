import "./App.css";
import { css } from "@/styled-system/css";

import { createSignal } from "solid-js";

export default function App() {
  const [count, setCount] = createSignal(0);

  return (
    <div class={css({ height: "[100vh]", color: "white", bg: "gray.950" })} >
      <button
        class={css({
          bg: "blue.500",
          p: "3",
          rounded: "3xl",
          fontWeight: "medium",
          color: "white",
          transition: "[transform 0.1s ease, background-color 0.1s ease]",
          _hover: { bg: "blue.600" },
          _active: { bg: "blue.500", transform: "scale(0.96)" }

        })}
        onClick={() => setCount(count() + 1)}
      >
        Clicks: {count()}
      </button>
    </div>
  );
}
