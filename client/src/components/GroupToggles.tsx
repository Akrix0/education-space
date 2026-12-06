import { useState } from 'react';
import { api } from '../api/client';
import type { Group } from '../types';

interface GroupTogglesProps {
  group: Group;
  onUpdated: (group: Group) => void;
}

export default function GroupToggles({ group, onUpdated }: GroupTogglesProps) {
  const [busyField, setBusyField] = useState<'allowMaterialsView' | 'allowStudentMessages' | null>(null);

  const toggle = async (field: 'allowMaterialsView' | 'allowStudentMessages') => {
    setBusyField(field);
    try {
      const updated = await api.groups.update(group.id, {
        [field]: !group[field],
      });
      onUpdated(updated);
    } finally {
      setBusyField(null);
    }
  };

  return (
    <div className="toggle-list">
      <label className="toggle-item">
        <button
          type="button"
          role="switch"
          aria-checked={group.allowMaterialsView}
          className={`toggle-switch ${group.allowMaterialsView ? 'on' : ''}`}
          disabled={busyField !== null}
          onClick={() => void toggle('allowMaterialsView')}
        >
          <span className="toggle-knob" />
        </button>
        <span>Доступ до конспектів і матеріалів</span>
      </label>

      <label className="toggle-item">
        <button
          type="button"
          role="switch"
          aria-checked={group.allowStudentMessages}
          className={`toggle-switch ${group.allowStudentMessages ? 'on' : ''}`}
          disabled={busyField !== null}
          onClick={() => void toggle('allowStudentMessages')}
        >
          <span className="toggle-knob" />
        </button>
        <span>Надсилання файлів/повідомлень викладачу</span>
      </label>
    </div>
  );
}
