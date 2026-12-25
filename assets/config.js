// 공개 페이지 설정. 상담 폼·구성원 인증·분석 기능은 별도 연결 후 활성화합니다.
window.TRINITY_CONFIG = {
  preview: false,
  cms: { url: "https://uqzqgvyuswqmgwdphytl.supabase.co", publishableKey: "sb_publishable_mNFbn5VulkWtuyuIl_pqtQ_EUJANOMy", demo: false, emailRecoveryEnabled: false },
  allowFormSubmission: false,
  analytics: { enabled: false, measurementId: "" }, // 정식 공개 후 개인정보 안내·측정 ID 확인 시 활성화
  event: {
    enabled: false,
    title: "트리니티 경영자문 안내",
    message: "새로운 소식을 이곳에 표시할 수 있습니다.",
    url: "insights.html",
    startsAt: "", // 예: 2027-01-01T00:00:00+09:00
    endsAt: ""
  }
};
