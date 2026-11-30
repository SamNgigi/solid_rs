import { mainContainer } from "@/ui/recipes/layout.recipe";
import { button } from "@/ui/recipes/buttons.recipe";

import { createSignal } from "solid-js";

export default function ProductRoot() {
  const [count, setCount] = createSignal(0);

  return (
    <div class={mainContainer}>
      <button class={button()} onClick={() => setCount(count() + 1)}>
        Clicks: {count()}
      </button>
    </div>
  );
}
