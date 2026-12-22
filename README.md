# Monitor Red

Aplicación web de monitoreo de red desarrollada con **FastAPI, React y Vite**.

El proyecto surge de la idea de centralizar la información de la red en un panel web sencillo, donde sea fácil consultar los datos y visualizar el estado del sistema.

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)

---

## Acerca del proyecto

Monitor Red combina una API desarrollada en Python con una interfaz web en React.

La aplicación está dividida en dos partes. El backend se encarga de procesar y servir los datos mediante FastAPI, mientras que el frontend se ocupa de presentarlos en el panel de la aplicación.

## Tecnologías utilizadas

| Tecnología | Uso |
| --- | --- |
| Python | Desarrollo del backend |
| FastAPI | Creación de la API |
| React | Interfaz de usuario |
| Vite | Servidor de desarrollo y compilación |
| JavaScript | Lógica del frontend |

## Estructura del proyecto

```text
monitor_red/
├── backend/          # API desarrollada con FastAPI
├── frontend/         # Interfaz desarrollada con React y Vite
├── .gitignore
└── README.md
```

## Instalación local

### Requisitos

Antes de comenzar, asegúrate de tener instalado lo siguiente

- Python 3
- Node.js y npm
- Git

### 1. Clonar el repositorio

```bash
git clone https://github.com/SantiagoArroyoBr/monitor_red.git
cd monitor_red
```

### 2. Configurar el backend

Entra en la carpeta del backend y crea un entorno virtual.

```bash
cd backend
python -m venv .venv
```

Activa el entorno virtual.

**Windows (PowerShell)**

```powershell
.\.venv\Scripts\Activate.ps1
```

**Linux / macOS**

```bash
source .venv/bin/activate
```

Instala las dependencias del proyecto.

```bash
pip install -r requirements.txt
```

### 3. Configurar el frontend

Abre otra terminal desde la raíz del proyecto.

```bash
cd frontend
npm install
npm run dev
```

Vite mostrará una dirección local en la terminal. Normalmente estará disponible en

```text
http://localhost:5173
```

## Modo demo

Para mostrar la interfaz sin depender de una red real, el proyecto puede utilizar datos simulados.

Este modo resulta útil para presentar el panel, probar componentes visuales y revisar los cambios de la interfaz durante el desarrollo.

## Despliegue

El frontend se puede compilar con Vite mediante el siguiente comando.

```bash
npm run build
```

Los archivos generados se guardan normalmente en la carpeta `dist/`.

Esta carpeta puede publicarse en un servicio de alojamiento estático como GitHub Pages.

Para utilizar la aplicación con el backend activo, FastAPI debe estar alojado en un servicio compatible con Python y el frontend debe tener configurada la dirección de la API.

## Autor

**Santiago Arroyo**

[GitHub](https://github.com/SantiagoArroyoBr)

---

Proyecto desarrollado con Python, FastAPI y React.
