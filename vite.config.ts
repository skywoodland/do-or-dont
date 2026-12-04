import { defineConfig } from "vite";

// 상대 경로로 빌드해서 어느 정적 호스팅에 올려도 열리게 해요.
export default defineConfig({
  base: "./",
});
