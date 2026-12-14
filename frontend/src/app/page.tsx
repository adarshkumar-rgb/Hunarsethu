"use client";

import { useEffect, useState } from "react";

type ApiStatus = {
  status: string;
  service: string;
};

export default function Home() {
  const [apiStatus, setApiStatus] = useState("Checking...");

  useEffect(() => {
    const controller = new AbortController();

    async function checkAPI() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/health`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("API request failed");
        }

        const data: ApiStatus = await response.json();

        setApiStatus(`${data.service} - ${data.status}`);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setApiStatus("Backend disconnected");
      }
    }

    checkAPI();

    return () => controller.abort();
  }, []);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#F7F2E9] text-[#292E2A]">
      <h1 className="text-4xl font-bold text-[#285C49]">
        HunarSetu
      </h1>

      <p className="mt-3 text-lg">
        Empowering craftsmanship through technology.
      </p>

      <div className="mt-8 rounded-xl bg-white p-6 shadow-sm">
        <p className="font-semibold">Backend connection</p>
        <p className="mt-2">{apiStatus}</p>
      </div>
    </main>
  );
}