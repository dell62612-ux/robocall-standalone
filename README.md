# Robocall Platform - Standalone

Plataforma de robocalls con IA usando Retell AI, lista para Render/Hostinger.

## 🚀 Características

✅ Gestión de campañas (crear, editar, iniciar, pausar, resumir, eliminar)
✅ Carga masiva de leads desde CSV
✅ Sistema de llamadas automatizadas con Retell AI
✅ Historial con transcripciones y análisis
✅ Dashboard con métricas en tiempo real
✅ Sistema de pagos con Stripe

## 📋 Variables de Entorno

Ver archivo `.env.example` para la lista completa de variables requeridas.

## 🌐 Deployment en Render

1. Crea un Web Service en [Render](https://dashboard.render.com/)
2. Conecta este repositorio
3. Build Command: `npm install && npm run build`
4. Start Command: `npm start`
5. Agrega las variables de entorno del archivo `.env.example`

## 🔧 Configurar Webhooks

**Stripe:**
- URL: `https://tu-app.onrender.com/api/webhooks/stripe`
- Eventos: `checkout.session.completed`, `payment_intent.*`

**Retell:**
- URL: `https://tu-app.onrender.com/api/webhooks/calls`

## 📊 Base de Datos

Recomendado: [TiDB Cloud](https://tidbcloud.com) (gratis)

## 🔐 Seguridad

⚠️ **Sin autenticación** - Para producción, implementa sistema de login.

## 📄 Licencia

MIT

