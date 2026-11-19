import type { CreatedUser } from '../lib/types';
import { Field } from './ui';

// Yeni hesap: varsayılan olarak "şifreni belirle" davet e-postası gönderilir;
// istenirse ilk şifre elle de verilebilir.
export default function InviteFields({
  invite,
  onInvite,
  password,
  onPassword,
}: {
  invite: boolean;
  onInvite: (value: boolean) => void;
  password: string;
  onPassword: (value: string) => void;
}) {
  return (
    <fieldset className="choice-group">
      <legend>Şifre</legend>
      <label className="check">
        <input
          type="radio"
          name="password-mode"
          checked={invite}
          onChange={() => onInvite(true)}
        />{' '}
        Davet e-postası gönder (önerilen) — kişi şifresini kendisi belirler
      </label>
      <label className="check">
        <input
          type="radio"
          name="password-mode"
          checked={!invite}
          onChange={() => onInvite(false)}
        />{' '}
        İlk şifreyi ben belirleyeceğim
      </label>
      {!invite && (
        <Field
          label="İlk şifre (en az 12 karakter)"
          type="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          value={password}
          onChange={(e) => onPassword(e.target.value)}
        />
      )}
    </fieldset>
  );
}

export function inviteMessage(created: CreatedUser, label: string) {
  if (created.invitationSent === undefined)
    return `${label} oluşturuldu: ${created.name}. İlk şifreyi kendisine iletin.`;
  return created.invitationSent
    ? `${label} oluşturuldu: ${created.name}. ${created.email} adresine şifre belirleme bağlantısı gönderildi (72 saat geçerli).`
    : `${label} oluşturuldu: ${created.name}, ancak davet e-postası gönderilemedi. Kişi giriş ekranındaki “Şifremi unuttum” bağlantısıyla şifre belirleyebilir.`;
}
