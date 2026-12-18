import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/400.css'
import './style.css'
import { siteConfig } from './data/siteConfig'
import { Header, Intro } from './components/Intro'
import { Catalog, Calculator } from './components/Catalog'
import { FactoryInfo, Contacts, Documents, Footer } from './components/Company'
import { LeadDialog, Legal, Cookies } from './components/Dialogs'
import { Entrance } from './components/Entrance'
import { FlowerBackdrop } from './components/FlowerBackdrop'
import { playSound } from './sound'

const key = siteConfig.cookies.key
function App() {
  const [dialog, setDialog] = useState(null)
  const [documentId, setDocumentId] = useState(null)
  const [items, setItems] = useState([])
  const [order, setOrder] = useState(null)
  const [cookies, setCookies] = useState(() => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  })
  const [settings, setSettings] = useState(false)
  function toggle(sku) {
    playSound()
    setItems((prev) => (prev.includes(sku) ? prev.filter((item) => item !== sku) : [...prev, sku]))
  }
  function open(type) {
    playSound(type ? 'transition' : 'close')
    setDialog(type)
  }
  function legal(id) {
    playSound(id ? 'transition' : 'close')
    setDocumentId(id)
  }
  function choose(value) {
    setCookies(value)
    setSettings(false)
    try {
      localStorage.setItem(key, value)
    } catch {
      /* Приватный режим без хранилища */
    }
  }
  function complete(type) {
    if (type === 'quote') {
      setItems([])
      setOrder(null)
    }
  }
  return (
    <>
      <Entrance />
      <div id="home" />
      <Header open={open} />
      <FlowerBackdrop />
      <main>
        <Intro open={open} />
        <Catalog items={items} toggle={toggle} open={open} />
        <Calculator
          send={(order) => {
            setOrder(order)
            open('quote')
          }}
        />
        <FactoryInfo open={open} />
        <Documents open={open} legal={legal} />
        <Contacts open={open} allowMap={cookies === 'all'} />
      </main>
      <Footer
        legal={legal}
        settings={() => {
          playSound('transition')
          setSettings(true)
        }}
      />
      {dialog && (
        <LeadDialog
          key={dialog}
          type={dialog}
          close={() => open(null)}
          legal={legal}
          items={items}
          toggle={toggle}
          order={order}
          removeOrder={() => setOrder(null)}
          quote={() => open('quote')}
          complete={complete}
        />
      )}
      {documentId && <Legal id={documentId} close={() => legal(null)} back={!!dialog} />}
      {(!cookies || settings) && <Cookies show={settings} choose={choose} legal={legal} />}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
