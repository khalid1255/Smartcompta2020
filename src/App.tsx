import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, BookOpen, BriefcaseBusiness,
  CalendarDays, ChevronDown, CircleHelp, FileCheck2, FileText, LayoutDashboard,
  Menu, Search, Settings, ShieldCheck, Users, Wallet, X, UserPlus, Plus, Copy
} from 'lucide-react'

const navigation = [
  { label: 'Tableau de bord', icon: LayoutDashboard },
  { label: 'Clients & entreprises', icon: Users },
  { label: 'Documents', icon: FileText },
  { label: 'Calendrier fiscal', icon: CalendarDays },
  { label: 'Catalogue & tarifs', icon: BookOpen },
  { label: 'Devis & factures', icon: FileCheck2 },
  { label: 'Gestion financière', icon: Wallet },
  { label: 'Journal d’audit', icon: ShieldCheck },
]

const tasks = [
  { title: 'Déclaration de TVA', detail: 'Société Atlas Services', date: 'Avant le 20 décembre', status: 'À traiter', tone: 'amber' },
  { title: 'Dossier client à compléter', detail: 'Bureau d’études Al Amal', date: '16 décembre', status: 'En attente', tone: 'blue' },
  { title: 'Facture FAC-2026-018', detail: 'Règlement reçu', date: '13 décembre', status: 'Payée', tone: 'green' },
]

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginMode, setLoginMode] = useState<'cabinet' | 'client'>('cabinet')
  const [loginIf, setLoginIf] = useState('')
  const [loginClientCode, setLoginClientCode] = useState('')
  const [portalClient, setPortalClient] = useState<{name:string; if_number:string | null; ice:string | null; address:string | null; phone:string | null; email:string | null} | null>(null)
  const [portalError, setPortalError] = useState('')
  const [accessCredentials, setAccessCredentials] = useState<{client_name:string; if_number:string; access_code:string} | null>(null)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthLoading(false) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => listener.subscription.unsubscribe()
  }, [])
  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')
    setLoginBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword })
    if (error) setLoginError('Adresse e-mail ou mot de passe incorrect. Vérifiez vos identifiants.')
    setLoginBusy(false)
  }
  const handleClientLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')
    const normalizedIf = loginIf.replace(/\s+/g, '')
    if (!/^[0-9]{1,20}$/.test(normalizedIf)) {
      setLoginError('Veuillez saisir un IF valide.')
      return
    }
    setLoginBusy(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: `if-${normalizedIf}@clients.smartcompta.app`,
      password: loginClientCode,
    })
    if (error) setLoginError('IF ou code d’accès incorrect. Vérifiez vos identifiants.')
    setLoginBusy(false)
  }
  const [active, setActive] = useState('Tableau de bord')
  const [menuOpen, setMenuOpen] = useState(false)
  const [clientModal, setClientModal] = useState(false)
  type Client = {id:string; name:string; type:string; if_number:string | null; ice:string | null; address:string | null; phone:string | null; email:string | null}
  const [clients, setClients] = useState<Client[]>([])
  const [clientsLoading, setClientsLoading] = useState(false)
  const [clientsSaving, setClientsSaving] = useState(false)
  const [clientsError, setClientsError] = useState('')
  const [clientForm, setClientForm] = useState({name:'', type:'Société', if_number:'', ice:'', address:'', phone:'', email:''})
  const [clientSearch, setClientSearch] = useState('')

  useEffect(() => {
    if (session?.user.app_metadata?.account_type !== 'client') { setPortalClient(null); setPortalError(''); return }
    let active = true
    const loadPortalClient = async () => {
      const { data, error } = await supabase.from('clients').select('name,if_number,ice,address,phone,email').eq('client_user_id', session.user.id).maybeSingle()
      if (!active) return
      if (error || !data) setPortalError('Impossible de charger votre espace. Contactez le cabinet SMART COMPTA.')
      else setPortalClient(data)
    }
    void loadPortalClient()
    return () => { active = false }
  }, [session?.user.id, session?.user.app_metadata?.account_type])

  useEffect(() => {
    if (!session?.user.id || session.user.app_metadata?.account_type === 'client') { setClients([]); return }
    let active = true
    const loadClients = async () => {
      setClientsLoading(true)
      setClientsError('')
      const { data, error } = await supabase.from('clients').select('id,name,type,if_number,ice,address,phone,email').order('created_at', { ascending: false })
      if (!active) return
      if (error) setClientsError('Impossible de charger les clients. Vérifiez la connexion et les autorisations Supabase.')
      else setClients((data ?? []) as Client[])
      setClientsLoading(false)
    }
    void loadClients()
    return () => { active = false }
  }, [session?.user.id])

  const saveClient = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!session?.user.id) return
    setClientsSaving(true)
    setClientsError('')
    const { data, error } = await supabase.from('clients').insert({
      owner_id: session.user.id,
      name: clientForm.name.trim(),
      type: clientForm.type,
      if_number: clientForm.if_number.replace(/\s+/g, '') || null,
      ice: clientForm.ice.trim() || null,
      address: clientForm.address.trim() || null,
      phone: clientForm.phone.trim() || null,
      email: clientForm.email.trim() || null,
    }).select('id,name,type,if_number,ice,address,phone,email').single()
    if (error) {
      setClientsSaving(false)
      setClientsError('Échec de l’enregistrement du client. Vérifiez les champs et réessayez.')
      return
    }
    setClients(current => [data as Client, ...current])
    setClientForm({name:'', type:'Société', if_number:'', ice:'', address:'', phone:'', email:''})
    setClientModal(false)
    if (data.type === 'Société') {
      const { data: credentials, error: accessError } = await supabase.functions.invoke('create-client-access', { body: { client_id: data.id } })
      if (accessError || !credentials?.success) {
        setClientsError(credentials?.error || accessError?.message || 'Le client a été enregistré, mais la création de son accès a échoué. Vérifiez son IF puis contactez le support.')
      } else {
        setAccessCredentials(credentials)
      }
    }
    setClientsSaving(false)
  }

  if (authLoading) return <div className="auth-screen"><div className="auth-card"><div className="brand-mark auth-mark">SC</div><h1>SMART COMPTA</h1><p>Vérification de votre session sécurisée…</p></div></div>
  if (!session) return (
    <div className="auth-screen"><section className="auth-card"><div className="brand-mark auth-mark">SC</div><p className="auth-eyebrow">{loginMode === 'cabinet' ? 'ESPACE CABINET' : 'ESPACE CLIENT'}</p><h1>SMART COMPTA</h1><p className="auth-subtitle">Accédez à votre espace sécurisé.</p>
      <div className="login-switch"><button type="button" className={loginMode === 'cabinet' ? 'selected' : ''} onClick={() => {setLoginMode('cabinet');setLoginError('')}}>Cabinet</button><button type="button" className={loginMode === 'client' ? 'selected' : ''} onClick={() => {setLoginMode('client');setLoginError('')}}>Client</button></div>
      {loginMode === 'cabinet' ? <form onSubmit={handleLogin}><label>Adresse e-mail<input type="email" required autoComplete="username" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} placeholder="Votre adresse e-mail" /></label><label>Mot de passe<input type="password" required autoComplete="current-password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} placeholder="Votre mot de passe" /></label>{loginError && <p className="auth-error" role="alert">{loginError}</p>}<button className="primary-button auth-submit" type="submit" disabled={loginBusy}>{loginBusy ? 'Connexion…' : 'Se connecter'}</button></form> : <form onSubmit={handleClientLogin}><label>Identifiant fiscal (IF)<input inputMode="numeric" required autoComplete="username" value={loginIf} onChange={e => setLoginIf(e.target.value)} placeholder="Votre IF" /></label><label>Code d’accès<input type="password" required autoComplete="current-password" value={loginClientCode} onChange={e => setLoginClientCode(e.target.value)} placeholder="Code fourni par le cabinet" /></label>{loginError && <p className="auth-error" role="alert">{loginError}</p>}<button className="primary-button auth-submit" type="submit" disabled={loginBusy}>{loginBusy ? 'Connexion…' : 'Accéder à mon espace'}</button></form>}
      <p className="auth-footnote">Accès réservé aux utilisateurs autorisés.</p></section></div>
  )
  if (session.user.app_metadata?.account_type === 'client') return (
    <div className="auth-screen"><section className="auth-card client-portal-card"><div className="brand-mark auth-mark">SC</div><p className="auth-eyebrow">ESPACE CLIENT SÉCURISÉ</p><h1>{portalClient?.name || 'Mon entreprise'}</h1><p className="auth-subtitle">Bienvenue dans votre espace SMART COMPTA.</p>{portalError && <p className="auth-error">{portalError}</p>}{portalClient && <div className="portal-details"><div><span>Identifiant fiscal</span><strong>{portalClient.if_number || '—'}</strong></div><div><span>ICE</span><strong>{portalClient.ice || '—'}</strong></div><div><span>Adresse</span><strong>{portalClient.address || '—'}</strong></div><div><span>Téléphone</span><strong>{portalClient.phone || '—'}</strong></div><div><span>Email</span><strong>{portalClient.email || '—'}</strong></div></div>}<p className="portal-coming">Vos documents et le suivi de vos dossiers seront disponibles ici progressivement.</p><button className="cancel-button portal-logout" onClick={() => supabase.auth.signOut()}>Se déconnecter</button></section></div>
  )
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">SC</div>
          <div><strong>SMART COMPTA</strong><span>GESTION & CONSEIL</span></div>
          <button className="icon-button close-menu" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu"><X size={19} /></button>
        </div>
        <div className="workspace-label">ESPACE CABINET</div>
        <nav className="nav-list">
          {navigation.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? 'active' : ''}`} onClick={() => { setActive(label); setMenuOpen(false) }}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={18} /></div><strong>Besoin d’aide ?</strong><p>Retrouvez les informations et l’assistance du cabinet.</p></div>
          <button className="nav-item"><Settings size={18} /><span>Paramètres</span></button>
          <div className="profile"><div className="avatar">SC</div><div className="profile-copy"><strong>Cabinet SMART COMPTA</strong><span>{session.user.email}</span></div><button className="signout-button" onClick={() => supabase.auth.signOut()} title="Se déconnecter">Déconnexion</button></div>
        </div>
      </aside>

      {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu" />}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button menu-toggle" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu"><Menu size={21} /></button>
            <div className="breadcrumb">Espace cabinet <span>/</span> <strong>{active}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="search-box"><Search size={17} /><input placeholder="Rechercher..." aria-label="Rechercher" /></label>
            <button className="icon-button notification" aria-label="Notifications"><Bell size={19} /><i /></button>
            <div className="top-avatar">SC</div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div><p className="eyebrow">LUNDI 14 DÉCEMBRE 2026</p><h1>{active === 'Tableau de bord' ? 'Bonjour, bienvenue !' : active}</h1><p className="subtitle">Voici un aperçu de l’activité de votre cabinet.</p></div>
            <button className="primary-button"><FileText size={17} /> Nouveau document</button>
          </div>

          {active === 'Clients & entreprises' ? (
            <section className="panel clients-page">
              <div className="clients-toolbar"><div><h2>Répertoire des clients</h2><p>Gérez les entreprises et les personnes physiques du cabinet.</p></div><button className="primary-button" onClick={() => setClientModal(true)}><UserPlus size={17}/> Ajouter un client</button></div>
              <div className="clients-summary"><div><strong>{clients.length}</strong><span>Clients enregistrés</span></div><div><strong>{clients.filter(c => c.type === 'Société').length}</strong><span>Sociétés</span></div><div><strong>{clients.filter(c => c.type === 'Personne physique').length}</strong><span>Personnes physiques</span></div></div>
              <label className="client-search"><Search size={17}/><input value={clientSearch} onChange={e => setClientSearch(e.target.value)} placeholder="Rechercher par nom, ICE, téléphone..."/></label>
              {clientsError && <p className="auth-error" role="alert">{clientsError}</p>}
              {clientsLoading ? <div className="clients-empty"><p>Chargement des clients enregistrés…</p></div> : clients.filter(c => [c.name,c.if_number ?? '',c.ice ?? '',c.address ?? '',c.phone ?? '',c.email ?? ''].join(' ').toLowerCase().includes(clientSearch.toLowerCase())).length > 0 ? (
                <div className="clients-table-wrap"><table className="clients-table"><thead><tr><th>Client</th><th>Type</th><th>IF</th><th>ICE</th><th>Adresse</th><th>Téléphone</th><th>Email</th></tr></thead><tbody>{clients.filter(c => [c.name,c.if_number ?? '',c.ice ?? '',c.address ?? '',c.phone ?? '',c.email ?? ''].join(' ').toLowerCase().includes(clientSearch.toLowerCase())).map(c => <tr key={c.id}><td><strong>{c.name}</strong></td><td>{c.type}</td><td>{c.if_number || '—'}</td><td>{c.ice || '—'}</td><td>{c.address || '—'}</td><td>{c.phone || '—'}</td><td>{c.email || '—'}</td></tr>)}</tbody></table></div>
              ) : <div className="clients-empty"><div className="empty-icon"><Users size={25}/></div><h3>{clientSearch ? 'Aucun résultat' : 'Aucun client pour le moment'}</h3><p>{clientSearch ? 'Essayez avec un autre terme de recherche.' : 'Commencez par ajouter votre premier client au répertoire.'}</p>{!clientSearch && <button className="primary-button" onClick={() => setClientModal(true)}><Plus size={17}/> Ajouter le premier client</button>}</div>}
            </section>
          ) : active === 'Tableau de bord' ? (
          <>
          <section className="stats-grid">
            <article className="stat-card"><div className="stat-top"><span>Clients actifs</span><span className="stat-icon purple"><Users size={19} /></span></div><strong>128</strong><div className="stat-foot positive"><ArrowUpRight size={15} /> +8,2 % <span>ce mois</span></div></article>
            <article className="stat-card"><div className="stat-top"><span>Chiffre d’affaires</span><span className="stat-icon blue"><Wallet size={19} /></span></div><strong>48 650 <small>DH</small></strong><div className="stat-foot positive"><ArrowUpRight size={15} /> +12,5 % <span>ce mois</span></div></article>
            <article className="stat-card"><div className="stat-top"><span>Factures en attente</span><span className="stat-icon orange"><FileText size={19} /></span></div><strong>12</strong><div className="stat-foot negative"><ArrowDownRight size={15} /> 3 <span>à relancer</span></div></article>
            <article className="stat-card"><div className="stat-top"><span>Échéances fiscales</span><span className="stat-icon green"><CalendarDays size={19} /></span></div><strong>5</strong><div className="stat-foot muted"><Activity size={15} /> <span>dans les 15 jours</span></div></article>
          </section>

          <section className="dashboard-grid">
            <article className="panel activity-panel">
              <div className="panel-heading"><div><h2>Activité financière</h2><p>Suivi des encaissements du cabinet</p></div><button className="select-button">Cette année <ChevronDown size={15} /></button></div>
              <div className="chart-summary"><strong>326 450 DH</strong><span className="positive"><ArrowUpRight size={15} /> 9,4 %</span></div>
              <div className="chart-area">
                <div className="chart-y"><span>80k</span><span>60k</span><span>40k</span><span>20k</span><span>0</span></div>
                <div className="chart-main"><div className="chart-gridlines"><i /><i /><i /><i /><i /></div><div className="bars">{[42,58,48,72,61,84,68,92,73,86,65,96].map((h,i)=><div className="bar-wrap" key={i}><div className="bar" style={{height:`${h}%`}} /></div>)}</div><div className="chart-x"><span>Jan</span><span>Mar</span><span>Mai</span><span>Juil</span><span>Sep</span><span>Nov</span></div></div>
              </div>
            </article>
            <article className="panel deadlines-panel">
              <div className="panel-heading"><div><h2>Prochaines échéances</h2><p>Vos tâches à ne pas manquer</p></div><button className="text-button">Voir tout</button></div>
              <div className="task-list">{tasks.map((task) => <div className="task" key={task.title}><div className={`task-dot ${task.tone}`} /><div className="task-copy"><strong>{task.title}</strong><span>{task.detail}</span><small>{task.date}</small></div><span className={`status ${task.tone}`}>{task.status}</span></div>)}</div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="panel quick-panel"><div className="panel-heading"><div><h2>Accès rapide</h2><p>Les actions les plus utilisées</p></div></div><div className="quick-actions"><button><span className="quick-icon purple"><Users size={19} /></span><b>Ajouter un client</b></button><button><span className="quick-icon blue"><FileText size={19} /></span><b>Créer un devis</b></button><button><span className="quick-icon green"><BriefcaseBusiness size={19} /></span><b>Suivi financier</b></button><button><span className="quick-icon orange"><CalendarDays size={19} /></span><b>Voir le calendrier</b></button></div></article>
            <article className="panel security-panel"><div className="security-symbol"><ShieldCheck size={22} /></div><div><h2>Espace de gestion sécurisé</h2><p>Vos informations professionnelles seront centralisées dans un espace privé.</p><span className="security-note">Connexion sécurisée à configurer</span></div></article>
          </section>
          </>
          ) : <section className="panel coming-soon"><div className="empty-icon"><Settings size={24}/></div><h2>{active}</h2><p>Cette rubrique sera activée progressivement.</p></section>}
          <footer>© 2026 SMART COMPTA <span>Plateforme de gestion comptable et administrative</span></footer>
        </div>
        {accessCredentials && <div className="modal-backdrop"><section className="client-modal credentials-modal" role="dialog" aria-modal="true" aria-labelledby="credentials-title"><div className="modal-heading"><div><h2 id="credentials-title">Accès client créé</h2><p>Transmettez ces identifiants au responsable de l’entreprise.</p></div><button className="icon-button" onClick={() => setAccessCredentials(null)} aria-label="Fermer"><X size={20}/></button></div><div className="credential-field"><span>Entreprise</span><strong>{accessCredentials.client_name}</strong></div><div className="credential-field"><span>Identifiant fiscal (IF)</span><strong>{accessCredentials.if_number}</strong></div><div className="credential-field"><span>Code d’accès</span><strong className="access-code">{accessCredentials.access_code}</strong></div><p className="session-warning">Important : copiez et transmettez ce code maintenant. Il ne sera plus affiché après la fermeture de cette fenêtre.</p><div className="modal-actions"><button className="primary-button" onClick={() => navigator.clipboard.writeText(`IF : ${accessCredentials.if_number}\nCode d’accès : ${accessCredentials.access_code}`)}><Copy size={16}/> Copier les identifiants</button><button className="cancel-button" onClick={() => setAccessCredentials(null)}>Terminer</button></div></section></div>}
        {clientModal && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setClientModal(false)}}><section className="client-modal" role="dialog" aria-modal="true" aria-labelledby="client-modal-title"><div className="modal-heading"><div><h2 id="client-modal-title">Ajouter un client</h2><p>Renseignez les informations principales.</p></div><button className="icon-button" onClick={() => setClientModal(false)} aria-label="Fermer"><X size={20}/></button></div><form onSubmit={saveClient}><label>Nom / Raison sociale *<input required autoFocus value={clientForm.name} onChange={e => setClientForm({...clientForm,name:e.target.value})} placeholder="Nom du client ou de l’entreprise"/></label><label>Type de client<select value={clientForm.type} onChange={e => setClientForm({...clientForm,type:e.target.value})}><option>Société</option><option>Personne physique</option></select></label><label>Identifiant fiscal (IF){clientForm.type === 'Société' ? ' *' : ''}<input required={clientForm.type === 'Société'} inputMode="numeric" pattern="[0-9]{1,20}" title="Saisissez un IF composé de 1 à 20 chiffres." value={clientForm.if_number} onChange={e => setClientForm({...clientForm,if_number:e.target.value})} placeholder="Identifiant fiscal"/></label><label>ICE<input value={clientForm.ice} onChange={e => setClientForm({...clientForm,ice:e.target.value})} placeholder="Identifiant commun de l’entreprise"/></label><label>Adresse<input value={clientForm.address} onChange={e => setClientForm({...clientForm,address:e.target.value})} placeholder="Adresse complète de l’entreprise"/></label><div className="form-two-cols"><label>Téléphone<input value={clientForm.phone} onChange={e => setClientForm({...clientForm,phone:e.target.value})} placeholder="06..."/></label><label>Email<input type="email" value={clientForm.email} onChange={e => setClientForm({...clientForm,email:e.target.value})} placeholder="client@email.com"/></label></div><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setClientModal(false)}>Annuler</button><button type="submit" className="primary-button" disabled={clientsSaving}><Plus size={16}/> {clientsSaving ? 'Enregistrement…' : 'Ajouter le client'}</button></div></form></section></div>}
      </main>
    </div>
  )
}

export default App
