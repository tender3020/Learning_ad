import { lazy, Suspense } from "react";

const WireframeSphere = lazy(() => import("./WireframeSphere"));

/** 纯装饰背景，three.js 加载完再出现，不阻塞页面 */
export default function LazyWireframeSphere({ opacity }: { opacity?: number }) {
  return (
    <Suspense fallback={null}>
      <WireframeSphere opacity={opacity} />
    </Suspense>
  );
}
