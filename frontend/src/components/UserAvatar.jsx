import React, { useEffect, useState } from 'react';
import { API_ORIGIN } from '../config';
import maleAvatar from '../assets/avatar-male.png';
import femaleAvatar from '../assets/avatar-female.png';

// Default picture for someone without a photo: female art for FEMALE,
// the male art for everyone else (including no gender saved).
export const defaultAvatar = (gender) =>
  (String(gender || '').trim().toUpperCase() === 'FEMALE' ? femaleAvatar : maleAvatar);

// "/media/x.jpg" -> full URL on the backend; full / blob / data URLs stay as they are.
export const mediaUrl = (path) => {
  if (!path) return null;
  if (/^(https?:|blob:|data:)/i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
};

// <UserAvatar src={profile_picture} gender="FEMALE" size={40} />
// Shows the photo, or the gender picture if there is none or it fails to load.
const UserAvatar = ({ src, gender, size, alt = '', className = '', style, ...rest }) => {
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [src]);
  const url = (!broken && mediaUrl(src)) || defaultAvatar(gender);
  return (
    <img
      src={url}
      alt={alt}
      className={`yk-avatar ${className}`.trim()}
      draggable={false}
      onError={() => setBroken(true)}
      style={{
        ...(size ? { width: size, height: size } : null),
        borderRadius: '50%', objectFit: 'cover', display: 'block', flex: size ? `0 0 ${size}px` : undefined,
        ...style,
      }}
      {...rest}
    />
  );
};

export default UserAvatar;
