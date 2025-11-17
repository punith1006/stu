# Dynamic Testing Platform - Frontend UI

A beautiful, modern web interface for the Dynamic Testing API with Frutiger Aero aesthetic and smooth animations.

## Features

- 🎨 **Frutiger Aero Theme** - Beautiful gradients, glassmorphism effects, and nature-inspired colors
- 🌓 **Light/Dark Mode** - Seamless theme switching with persistent preferences
- ✨ **Smooth Animations** - Fluid transitions and hover effects throughout
- 📱 **Responsive Design** - Works beautifully on desktop, tablet, and mobile devices
- 🔄 **Real-time Updates** - Dynamic data loading and updates

## Getting Started

1. **Open the HTML file** - Simply open `index.html` in a modern web browser (Chrome, Firefox, Edge, Safari)

2. **Configure API Settings** - In the Configuration panel at the top:
   - Set your API URL (default: `http://localhost:8000`)
   - Enter your Client ID (UUID)

3. **Start Using** - Navigate through the different sections:
   - **Dashboard** - Overview of your platform statistics
   - **Question Banks** - Manage question banks and questions
   - **Users** - Create and manage users
   - **Assessments** - Create and manage assessment sessions
   - **Practice** - Start practice sessions with spaced repetition

## File Structure

```
├── index.html      # Main HTML structure
├── styles.css      # Frutiger Aero styling with light/dark themes
└── app.js          # API interactions and UI logic
```

## Theme Customization

The theme uses CSS custom properties (variables) that can be easily customized in `styles.css`:

- **Light Mode Colors** - Defined in `:root`
- **Dark Mode Colors** - Defined in `[data-theme="dark"]`

Key color variables:
- `--bg-primary` / `--bg-secondary` - Background colors
- `--bg-glass` - Glassmorphism background
- `--accent-blue`, `--accent-cyan`, `--accent-green` - Accent colors
- `--gradient-primary`, `--gradient-accent` - Gradient definitions

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## Notes

- The UI connects to your FastAPI backend running on the configured URL
- All API calls are made using the Fetch API
- Theme preference is saved in localStorage
- Configuration settings are persisted across sessions

## Troubleshooting

- **CORS Issues**: Make sure your FastAPI backend has CORS enabled for your frontend origin
- **API Errors**: Check the browser console for detailed error messages
- **Theme Not Switching**: Clear browser cache and reload

Enjoy your beautiful testing platform! 🚀

