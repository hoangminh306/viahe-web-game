// Ask for camera / microphone with our own explanation first, then the browser prompt.
export type Perm = 'camera' | 'microphone';

const TEXT: Record<Perm, { title: string; body: string; allow: string; skip: string; denied: string }> = {
  camera: {
    title: 'Cho VIAHE dùng camera nha',
    body: 'Camera chỉ bật lúc đếm 3, 2, 1 để chụp ảnh chung. Nền ảnh được tách ngay trên máy bạn, và ảnh chỉ hiện cho người trong phòng.',
    allow: 'Cho phép camera', skip: 'Dùng nhân vật thay', denied: 'Camera đang bị chặn',
  },
  microphone: {
    title: 'Cho VIAHE dùng micro nha',
    body: 'Micro chỉ thu âm khi bạn đang giữ nút. Thả nút ra là bạn bè trong phòng nghe được, kèm chữ hiện trên nhân vật của bạn.',
    allow: 'Cho phép micro', skip: 'Để sau', denied: 'Micro đang bị chặn',
  },
};

async function state(kind: Perm): Promise<PermissionState | 'unknown'> {
  try { return (await navigator.permissions.query({ name: kind as PermissionName })).state; } catch { return 'unknown'; }
}
const granted = (k: Perm) => { try { return sessionStorage.getItem(`vh_perm_${k}`) === '1'; } catch { return false; } };
const remember = (k: Perm) => { try { sessionStorage.setItem(`vh_perm_${k}`, '1'); } catch { /* ignore */ } };

// Resolves true when the device may be used now. Shows the explanation popup unless already granted.
export async function ensurePermission(kind: Perm): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  const st = await state(kind);
  if (st === 'granted' || (st === 'unknown' && granted(kind))) return true;
  const ov = document.getElementById('permov')!;
  const t = TEXT[kind];
  const title = document.getElementById('permtitle')!, body = document.getElementById('permbody')!;
  const allow = document.getElementById('permallow') as HTMLButtonElement, skip = document.getElementById('permskip') as HTMLButtonElement;
  const icon = document.getElementById('permicon')!;
  icon.dataset.kind = kind;
  const showDenied = () => {
    title.textContent = t.denied;
    body.textContent = 'Bấm biểu tượng ổ khóa (hoặc chữ "aA") cạnh địa chỉ trang web, bật lại quyền, rồi tải lại trang. Trên điện thoại có thể cần bật trong Cài đặt của trình duyệt.';
    allow.hidden = true;
  };
  title.textContent = t.title; body.textContent = t.body; allow.textContent = t.allow; skip.textContent = t.skip; allow.hidden = false;
  if (st === 'denied') showDenied();
  ov.classList.add('on');
  return new Promise((resolve) => {
    const done = (ok: boolean) => { ov.classList.remove('on'); allow.onclick = null; skip.onclick = null; resolve(ok); };
    skip.onclick = () => done(false);
    allow.onclick = async () => {
      allow.disabled = true;
      try {
        const s = await navigator.mediaDevices.getUserMedia(kind === 'camera' ? { video: true } : { audio: true });
        s.getTracks().forEach((tr) => tr.stop());
        remember(kind); done(true);
      } catch { showDenied(); }
      allow.disabled = false;
    };
  });
}
