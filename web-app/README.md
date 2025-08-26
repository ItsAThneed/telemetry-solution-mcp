# Telemetry Analytics Dashboard

A comprehensive React-based analytics dashboard for visualizing and analyzing telemetry data. Built with modern web technologies and designed for scalability and user experience.

## 🚀 Features

### Authentication & Security
- **OAuth Integration**: Sign in with Google or GitHub via Supabase Auth
- **Secure Sessions**: JWT-based authentication with automatic token refresh
- **Role-based Access**: Future-ready for different user permission levels

### Analytics Dashboards

#### 📊 **Overview Dashboard**
- Real-time metrics and KPIs
- Interactive date range filtering
- Session trends and error rate visualization
- Quick access to all analytics sections

#### 📱 **App Analytics**
- Application performance metrics
- Session counts and user distribution
- Version adoption tracking
- App-specific error rates and health monitoring

#### 👤 **Identity Analytics** 
- Device and user behavior insights
- Cross-app usage patterns
- Session history and frequency analysis
- Identity lifecycle tracking

#### 🎯 **Session Flow Analysis**
- Detailed event timelines for individual sessions
- Action sequence visualization
- Error occurrence mapping
- Performance bottleneck identification

#### ⚠️ **Error Monitoring**
- Application error tracking and analysis
- User feedback collection and categorization
- Error trend analysis
- Real-time issue detection

### 🎨 User Experience
- **Responsive Design**: Mobile-first approach with TailwindCSS
- **Loading States**: Skeleton screens and progress indicators
- **Error Boundaries**: Graceful error handling and recovery
- **Accessibility**: WCAG compliant interface design
- **Dark Mode Ready**: Theme system for future enhancement

### 🔧 Technical Features
- **Real-time Updates**: Live data refresh capabilities
- **Efficient Caching**: Smart data caching with React Query patterns
- **Performance Optimized**: Code splitting and lazy loading
- **Type Safety**: JSDoc annotations for better development experience
- **Testing**: Comprehensive test coverage with Vitest

## 🛠 Technology Stack

### Core Framework
- **React 18** - Modern React with hooks and concurrent features
- **Vite** - Fast build tool and development server
- **React Router** - Client-side routing and navigation

### Styling & UI
- **TailwindCSS** - Utility-first CSS framework
- **Recharts** - Responsive chart library
- **Custom Components** - Reusable UI component library

### Authentication
- **Supabase Auth** - OAuth and session management
- **JWT Tokens** - Secure authentication flow

### Data Management
- **Custom Hooks** - Data fetching and state management
- **Context API** - Global state management
- **Local Storage** - Client-side preferences

### Development & Testing
- **Vitest** - Fast unit testing framework
- **Testing Library** - React component testing utilities
- **ESLint** - Code quality and consistency

### Authentication Architecture
- **Session-Based**: Uses Supabase JWT tokens instead of static API keys
- **User Context**: Every API request includes authenticated user information
- **Security**: No sensitive credentials exposed in client-side code
- **Audit Trail**: Full tracking of which user performed which actions

## 📁 Project Structure

```
web-app/
├── public/                 # Static assets
├── src/
│   ├── components/        # Reusable UI components
│   │   ├── Chart.jsx      # Chart visualization components
│   │   ├── StatCard.jsx   # Metric display cards
│   │   ├── Layout.jsx     # App layout and navigation
│   │   └── ...
│   ├── contexts/          # React contexts
│   │   ├── AuthContext.jsx    # Authentication state
│   │   └── ApiContext.jsx     # API client management
│   ├── hooks/             # Custom React hooks
│   │   ├── useAsync.js        # Async state management
│   │   ├── useAnalytics.js    # Analytics data hooks
│   │   └── ...
│   ├── lib/               # Utility libraries
│   │   └── supabase.js        # Supabase client configuration
│   ├── pages/             # Page components
│   │   ├── Dashboard.jsx      # Main dashboard
│   │   ├── AppAnalytics.jsx   # App-specific analytics
│   │   ├── AuthPage.jsx       # Authentication page
│   │   └── ...
│   ├── utils/             # Utility functions
│   ├── App.jsx            # Main app component
│   ├── main.jsx          # App entry point
│   └── index.css         # Global styles
├── tests/                 # Test files
│   ├── components/        # Component tests
│   ├── contexts/          # Context tests
│   ├── pages/            # Page tests
│   └── setup.js          # Test configuration
└── package.json          # Dependencies and scripts
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm
- Supabase project (for authentication)
- Telemetry API server running (from Phase 2)

### Installation

1. **Clone and install dependencies**
   ```bash
   cd web-app
   npm install
   ```

2. **Environment Configuration**
   ```bash
   cp .env.example .env
   ```
   
   Configure your environment variables:
   ```env
   # Supabase Configuration (Required for Authentication)
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
   
   # Telemetry API Configuration  
   VITE_API_BASE_URL=http://localhost:3001/api/v1
   
   # Optional: Feature Flags
   VITE_ENABLE_ADMIN_FEATURES=false
   VITE_ENABLE_DEBUG_MODE=false
   ```
   
   **Note**: The dashboard now uses session-based authentication. API requests are authenticated using the user's Supabase JWT token instead of static API keys.

3. **Supabase Setup**
   - Create a new Supabase project
   - Enable Google and GitHub OAuth providers
   - Configure redirect URLs:
     - Development: `http://localhost:3000/auth/callback`
     - Production: `https://yourdomain.com/auth/callback`

4. **Start Development Server**
   ```bash
   npm run dev
   ```
   
   Dashboard will be available at `http://localhost:3000`

### Build for Production

```bash
npm run build
npm run preview  # Preview production build locally
```

## 🧪 Testing

### Run Tests
```bash
npm run test        # Run tests once
npm run test:ui     # Run tests with UI interface
```

### Test Coverage
The project includes comprehensive tests for:
- **Component Testing**: UI component behavior and rendering
- **Context Testing**: Authentication and API state management
- **Integration Testing**: User workflows and data flow
- **Hook Testing**: Custom hook logic and side effects

### Testing Strategy
- **Unit Tests**: Individual components and utilities
- **Integration Tests**: Component interactions and data flow  
- **Accessibility Tests**: WCAG compliance and screen reader support
- **Visual Regression**: UI consistency across browsers

## 📊 Analytics Features Deep Dive

### Dashboard Overview
- **Real-time Metrics**: Live updates of key performance indicators
- **Trend Analysis**: Historical data visualization with customizable date ranges
- **Quick Actions**: Direct navigation to detailed analytics sections
- **Health Monitoring**: System status and error rate tracking

### App Analytics
- **Performance Metrics**: Session counts, duration, and user engagement
- **Version Analysis**: Adoption rates and migration patterns
- **User Segmentation**: Identity-based usage analytics
- **Error Correlation**: Error rates mapped to app versions and features

### Identity Analytics  
- **Device Tracking**: Hardware-based identity recognition
- **Cross-app Behavior**: Usage patterns across multiple applications
- **Lifecycle Analysis**: User journey from first session to current activity
- **Segmentation**: User grouping based on behavior patterns

### Session Flow Analysis
- **Event Timeline**: Chronological view of user actions within sessions
- **Flow Visualization**: Action sequences and navigation patterns
- **Performance Insights**: Time-based analysis of user interactions
- **Error Context**: Error occurrences within the flow of user actions

## 🔐 Security Considerations

### Authentication Security
- **OAuth Only**: No password-based authentication reduces attack surface
- **Session-Based Auth**: Uses Supabase JWT tokens instead of client-side API keys
- **Token Management**: Automatic token refresh and secure session storage
- **User Context**: API requests include user identification for audit trails

### Data Protection
- **No Client-Side API Keys**: Session tokens eliminate exposed API keys
- **User-Specific Access**: All API calls authenticated with user context
- **Content Security**: XSS protection and sanitized data rendering
- **Session Expiry**: Automatic detection and handling of expiring sessions

### Privacy Compliance
- **Data Minimization**: Only necessary data is fetched and stored
- **User Control**: Clear indication of data usage and user controls
- **Audit Trails**: User action logging for security monitoring

## 🚀 Deployment

### CloudFlare Pages (Recommended)
1. **Build Configuration**
   ```bash
   npm run build
   ```

2. **Environment Variables**
   - Set production environment variables in CloudFlare dashboard
   - Configure build command: `npm run build`
   - Set output directory: `dist`

3. **Domain Configuration**
   - Configure custom domain
   - Update Supabase redirect URLs
   - Set up SSL/TLS encryption

### Alternative Deployment Options
- **Netlify**: Static site hosting with continuous deployment
- **Vercel**: Serverless deployment with automatic optimization
- **AWS S3 + CloudFront**: Enterprise-scale static site hosting

## 🔧 Configuration

### Dashboard Customization
- **Theme Configuration**: Color schemes and branding
- **Layout Options**: Sidebar navigation and responsive breakpoints
- **Chart Configuration**: Default chart types and styling
- **Refresh Intervals**: Automatic data refresh settings

### API Integration
- **Base URL Configuration**: Support for multiple API environments
- **Authentication Headers**: Flexible API key and JWT management
- **Request Interceptors**: Error handling and retry logic
- **Response Caching**: Optimized data fetching strategies

## 🤝 Contributing

### Development Workflow
1. **Feature Development**: Create feature branches from main
2. **Testing**: Ensure all tests pass and add new tests for features
3. **Code Review**: Pull request review process
4. **Documentation**: Update README and JSDoc comments

### Code Standards
- **ESLint Configuration**: Consistent code formatting and quality
- **Component Patterns**: Reusable component architecture
- **Performance**: Lazy loading and code splitting best practices
- **Accessibility**: WCAG 2.1 AA compliance

### Pull Request Template
- **Description**: Clear description of changes and motivation
- **Testing**: Test coverage for new features and bug fixes
- **Screenshots**: Visual changes documentation
- **Breaking Changes**: Clear indication of any breaking changes

## 📚 API Documentation

The dashboard connects to the Telemetry API (Phase 2) endpoints:

### Analytics Endpoints
- `GET /analytics/overview` - Dashboard overview statistics
- `GET /analytics/apps` - Application analytics data
- `GET /analytics/apps/:id/sessions` - App-specific session data
- `GET /analytics/identities/:id` - Identity behavior analytics
- `GET /analytics/actions/flow/:sessionId` - Session flow data

### Authentication
- **Bearer Token**: Supabase JWT token authentication (session-based)
- **User Context**: All requests include user ID and email for audit trails
- **Session Management**: Automatic token refresh and expiry detection
- **Security Headers**: User identification passed via `X-User-ID` and `X-User-Email`
- **Rate Limiting**: Request throttling and retry logic

For complete API documentation, see the [API Reference](../docs/api-reference.md).

## 🔮 Future Enhancements

### Planned Features
- **Real-time Notifications**: WebSocket-based live updates  
- **Advanced Filtering**: Dynamic query builder for complex analytics
- **Custom Dashboards**: User-configurable dashboard layouts
- **Data Export**: CSV/JSON export functionality
- **Mobile App**: React Native companion application

### Technical Improvements
- **PWA Support**: Progressive Web App capabilities
- **Offline Mode**: Local data caching for offline usage
- **Advanced Caching**: Redis integration for improved performance
- **Micro-frontends**: Modular architecture for scalability

## 📄 License

This project is part of the Telemetry Solution MCP and follows the same licensing terms as the parent project.

## 🆘 Support

For support and questions:
- **Documentation**: Check the [complete project documentation](../README.md)
- **Issues**: Create issues in the GitHub repository
- **Discussions**: Use GitHub Discussions for feature requests and questions

---

Built with ❤️ as part of the Telemetry Solution MCP project.