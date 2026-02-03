// src/App.js
import React from "react";
import TextOCR from "./components/TextOCR";

import "./app.css";

const App = ({ toggleTheme, mode }) => {
  return <TextOCR toggleTheme={toggleTheme} mode={mode} />;
};

export default App;
