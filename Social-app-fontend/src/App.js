import React from "react";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import RouterApp from "./Routes/RouterApp";
import AppToastContainer from "./Components/Common/AppToastContainer";
import TopLoadingBar from "./Components/Common/TopLoadingBar";

function App() {
  return (
    <BrowserRouter>
      <TopLoadingBar />
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route
          path="/*"
          element={
            <div className="min-h-dvh w-full bg-ig-ground text-ig-text">
              <RouterApp />
            </div>
          }
        />
      </Routes>
      <AppToastContainer />
    </BrowserRouter>
  );
}

export default App;
