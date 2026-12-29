import { Select } from '@base-ui/react/select'
import { Check, ChevronDown, type LucideIcon } from 'lucide-react'
import styles from './SelectField.module.css'

export function SelectField<Value extends string>({ label, value, items, onChange, icon: Icon, disabled, className }: {
  label: string
  value: Value | null
  items: readonly { value: Value; label: string }[]
  onChange: (value: Value) => void
  icon?: LucideIcon
  disabled?: boolean
  className?: string
}) {
  return <Select.Root<Value> items={items} value={value} disabled={disabled} onValueChange={(next) => {
    if (next !== null) onChange(next)
  }}>
    <Select.Trigger aria-label={label} className={className ? `${styles.trigger} ${className}` : styles.trigger}>
      {Icon && <Icon size={17} aria-hidden="true" />}
      <Select.Value className={styles.value} />
      <Select.Icon className={styles.icon}><ChevronDown size={15} aria-hidden="true" /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner className={styles.positioner} sideOffset={6} alignItemWithTrigger={false}>
        <Select.Popup className={styles.popup}>
          <Select.List>
            {items.map((item) => <Select.Item key={item.value} value={item.value} className={styles.item}>
              <Select.ItemText>{item.label}</Select.ItemText>
              <Select.ItemIndicator><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
            </Select.Item>)}
          </Select.List>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
}
