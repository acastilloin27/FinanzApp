import { LoaderCircle, Plus, X } from 'lucide-react'

export function Spinner({ label = 'Cargando...' }) {
  return <div className="spinner-wrap"><LoaderCircle className="spin" size={22} /><span>{label}</span></div>
}

export function PageHeader({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-header">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{subtitle && <p className="page-subtitle">{subtitle}</p>}</div>
      {action}
    </div>
  )
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header className="modal-header"><h2 id="modal-title">{title}</h2><button className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={19} /></button></header>
        {children}
      </section>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return <div className="empty-state"><span className="empty-icon">{Icon && <Icon size={22} />}</span><h3>{title}</h3><p>{description}</p>{action}</div>
}

export function AddButton({ children = 'Agregar', ...props }) {
  return <Button {...props}><Plus size={17} />{children}</Button>
}
