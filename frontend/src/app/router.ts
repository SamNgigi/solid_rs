import { createRouter } from "@solidjs/router";
import { appRoutes } from "./routes";

/**
 * The one router instance. Render it with RootLayout as the render-prop
 * child (see App.tsx); tests build their own instance over the same routes
 * with memoryHistory.
 */
export const Router = createRouter({ routes: appRoutes });

export const { paths } = Router;
