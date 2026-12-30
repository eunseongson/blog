"use client";

export default function ErrorPage() {
  return (
    <div className="mx-auto max-w-md py-20">
      <h1 className="text-xl font-bold">화면을 불러오지 못했어요</h1>
      <p className="mt-2 text-sub">인터넷 연결을 확인하고 새로고침해 주세요. 작성 중이던 초안은 이 브라우저에 남아 있어요.</p>
      <button className="btn btn-main mt-5" onClick={() => location.reload()}>새로고침</button>
    </div>
  );
}
