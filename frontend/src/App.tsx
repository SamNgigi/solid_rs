import "./App.css";

import RootLayout from "@/app/RootLayout";
import { Router } from "@/app/router";

export default function App() {
  return <Router>{(props) => <RootLayout>{props.children}</RootLayout>}</Router>;
}
