// 모든 E2E 시작 전에 실행: 운영 DB면 즉시 멈추고, 테스트 프로젝트가 일시정지됐으면 안내한다.
import { assertTestDatabase, TestDatabaseGuardError } from "../../scripts/test-db-guard.mjs";

export default async function globalSetup() {
  try {
    const { mode } = await assertTestDatabase();
    console.log(mode === "no-db" ? "[DB 검사] DB 설정 없음: DB 미연결 화면 검사만 실행합니다." : "[DB 검사] 테스트 전용 Supabase 프로젝트 확인(운영 아님).");
  } catch (error) {
    throw new Error(error instanceof TestDatabaseGuardError ? error.message : "[DB 검사] 알 수 없는 오류로 테스트를 멈춥니다.");
  }
}
