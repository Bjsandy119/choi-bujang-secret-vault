import { verifyNoteBackup } from '../../src/note-recovery.mjs';

// Local synthetic fixture only. Production recovery reads the private Supabase backup table.
export const STAGE10_TEST_NOTE_BACKUP = Object.freeze({
  id: 'b4000000-0000-4000-8000-000000000010',
  ownerId: 'b4000000-0000-4000-8000-0000000000b0',
  title: 'B 시험 계정 복구 연습',
  content: '이 내용은 가상 테스트 계정 B 전용 복구 연습 메모입니다. 실제 개인정보는 없습니다.',
  contentSha256: 'cb39e161db3ac5f522e4885fec8f132f1304b1693a3d65a906f9b7a7d77878e3',
});

if (!verifyNoteBackup(STAGE10_TEST_NOTE_BACKUP)) throw new Error('STAGE10_TEST_FIXTURE_INVALID');
