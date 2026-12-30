import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "협찬노트",
    short_name: "협찬노트",
    description: "블로그 협찬 일정과 글 초안을 한곳에서 관리합니다.",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f4f6",
    theme_color: "#ffffff",
    lang: "ko",
    icons: [
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/icon1.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
