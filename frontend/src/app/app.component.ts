import { Component, inject, signal, computed, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { UserService } from './services/user.service';
import { ProfileService } from './services/profile.service';
import { UserDocumentService } from './services/user-document.service';
import { DashboardService } from './services/dashboard.service';
import { PublicService } from './services/public.service';
import { HttpClient } from '@angular/common/http';
import { Profile, ComplianceStats } from './interfaces/user.interface';
import { AuditService, AuditLog } from './services/audit.service';
import { strongPasswordValidator, matchFieldsValidator } from './validators/password.validator';
import { AuthService } from './services/auth.service';
import { InformationRequestsService } from './services/information-requests.service';
import Swal from 'sweetalert2';
import { SettingsService } from './services/settings.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})

export class AppComponent implements OnInit {
  public userService = inject(UserService);
  private profileService = inject(ProfileService);
  private userDocService = inject(UserDocumentService);
  private dashboardService = inject(DashboardService);
  private publicService = inject(PublicService);
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  public auditService = inject(AuditService);
  private infoRequestService = inject(InformationRequestsService);
  private settingsService = inject(SettingsService);
  private cdr = inject(ChangeDetectorRef);

  Object = Object;

  title = 'Plataforma de Transparencia';

  // Bitácora
  auditLogs = signal<AuditLog[]>([]);
  auditFilters = {
    entity: '',
    action: '',
    from: '',
    to: ''
  };
  selectedAuditLog: AuditLog | null = null;
  showAuditDetail = false;

  showObligationsModal = false;

  showUserReviewModal = false;
  reviewingUserName = '';

  // ADMIN — Edición de tags
  editingTagsId: string | null = null;
  editingTagsType: 'profile' | 'docType' | null = null;
  editingTagsValue: string = '';

  // ========== BITÁCORA ==========
  loadAuditLogs() {
    const filters: any = {};
    if (this.auditFilters.entity) filters.entity = this.auditFilters.entity;
    if (this.auditFilters.action) filters.action = this.auditFilters.action;
    if (this.auditFilters.from) filters.from = this.auditFilters.from;
    if (this.auditFilters.to) filters.to = this.auditFilters.to;
    filters.limit = 100;

    this.auditService.getLogs(filters).subscribe({
      next: (logs) => this.auditLogs.set(logs),
      error: (err) => console.error('Error cargando bitácora', err)
    });
  }

  applyAuditFilters() {
    this.loadAuditLogs();
  }

  clearAuditFilters() {
    this.auditFilters = { entity: '', action: '', from: '', to: '' };
    this.loadAuditLogs();
  }

  viewAuditDetail(log: AuditLog) {
    this.selectedAuditLog = log;
    this.showAuditDetail = true;
  }

  closeAuditDetail() {
    this.showAuditDetail = false;
    this.selectedAuditLog = null;
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    return new Date(dateString).toLocaleString('es-MX', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getActionBadgeClass(action: string): string {
    switch (action) {
      case 'CREATE': return 'badge-success';
      case 'UPDATE': return 'badge-warning';
      case 'DELETE': return 'badge-danger';
      default: return 'badge-secondary';
    }
  }

  getActionIcon(action: string): string {
    switch (action) {
      case 'CREATE': return '➕';
      case 'UPDATE': return '✏️';
      case 'DELETE': return '🗑️';
      default: return '📋';
    }
  }

  // Vista actual
  currentView = signal<'public' | 'login'>('public');

  // Estado general
  isUploading = false;
  uploadSuccess = false;
  currentUserRole = '';
  currentUserProfile: any = null;
  selectedPeriod = this.getCurrentPeriod();

  showLoginModal = false;
  loginEmail = '';
  loginPassword = '';
  currentYear = new Date().getFullYear();

  // PANEL SUJETO OBLIGADO
  obligatedRequests = signal<any[]>([]);
  // 👈 CORRECCIÓN: Agregada Signal Computed faltante para el badge de notificaciones
  pendingRequestsCount = computed(() => {
    return this.obligatedRequests().filter(r => 
      ['PENDING', 'IN_PROGRESS', 'CLARIFICATION_REQUESTED', 'EXTENDED'].includes(r.status)
    ).length;
  });

  // ====== EXPLORADOR PÚBLICO ======
  explorerData = signal<any[]>([]);
  explorerYears = signal<string[]>([]);
  selectedExplorerYear = signal<string>('');
  expandedChapterId = signal<string | null>(null);
  expandedExplorerFractionId = signal<string | null>(null);
  explorerLoading = signal(false);
  explorerSearch = '';

  loadExplorerData(year?: string) {
    this.explorerLoading.set(true);
    this.publicService.getExplorerData(year).subscribe({
      next: (res) => {
        this.explorerData.set(res.data);
        this.explorerYears.set(res.availableYears);
        if (!this.selectedExplorerYear() && res.availableYears.length) {
          this.selectedExplorerYear.set(res.availableYears[0]);
        }
        this.explorerLoading.set(false);
      },
      error: () => this.explorerLoading.set(false),
    });
  }

  onExplorerYearChange(year: string) {
    this.selectedExplorerYear.set(year);
    this.loadExplorerData(year);
  }

  toggleChapter(id: string) {
    this.expandedChapterId.set(this.expandedChapterId() === id ? null : id);
    this.expandedExplorerFractionId.set(null);
  }

  toggleExplorerFraction(id: string) {
    this.expandedExplorerFractionId.set(this.expandedExplorerFractionId() === id ? null : id);
  }

  filteredExplorerData = computed(() => {
    const search = this.explorerSearch.toLowerCase().trim();
    if (!search) return this.explorerData();
    return this.explorerData().map(chapter => ({
      ...chapter,
      fractions: chapter.fractions.filter((f: any) =>
        f.fraction.name.toLowerCase().includes(search)
      ),
    })).filter(chapter => chapter.fractions.length > 0);
  });

  getSlotClass(slot: any): string {
    return slot.available
      ? 'bg-green-500 text-white hover:bg-green-600 cursor-pointer'
      : 'bg-base-200 text-base-400';
  }

  openExplorerDoc(slot: any) {
    if (slot.available && slot.fileUrl) {
      window.open(slot.fileUrl, '_blank');
    }
  }

  showExtensionModal = false;
  showResponseModal = false;
  showClarificationModal = false;
  selectedRequest: any = null;
  isSubmittingExtension = false;
  isSubmittingResponse = false;
  isUploadingFile = false;
  uploadedFileUrl = '';

  extensionForm = this.fb.group({
    justification: ['', [Validators.required, Validators.minLength(20)]]
  });

  responseForm = this.fb.group({
    responseText: ['', [Validators.required, Validators.minLength(20)]]
  });

  clarificationForm = this.fb.group({
    clarificationText: ['', [Validators.required, Validators.minLength(20)]]
  });

  // REGISTRO
  showRegisterModal = false;
  isRegistering = false;
  registrationSuccess = false;

  // EXPLORADOR JERÁRQUICO
  expandedSubjectId = signal<string | null>(null);
  expandedFractionId = signal<string | null>(null);

  // SOLICITUDES DE INFORMACIÓN (CITIZEN)
  showNewRequestModal = false;
  isSubmittingRequest = false;
  citizenRequests = signal<any[]>([]);
  obligatedSubjects = signal<any[]>([]);
  obligatedTab = signal<'obligations' | 'requests'>('obligations');
  
  newRequestForm = this.fb.group({
    obligatedSubjectId: ['', Validators.required],
    requestText: ['', [Validators.required, Validators.minLength(20)]]
  });

  // CIUDADANO - Responder Aclaración
  showCitizenClarificationModal = false;
  isSubmittingCitizenClarification = false;

  citizenClarificationForm = this.fb.group({
    clarificationResponse: ['', [Validators.required, Validators.minLength(20)]]
  });

  // CIUDADANO - Abrir modal de responder aclaración
  openCitizenClarificationModal(request: any) {
    this.selectedRequest = request;
    this.citizenClarificationForm.reset();
    this.showCitizenClarificationModal = true;
  }

  // CIUDADANO - Enviar respuesta a aclaración
  submitCitizenClarification() {
    if (this.citizenClarificationForm.invalid || !this.selectedRequest) {
      Object.keys(this.citizenClarificationForm.controls).forEach(key => {
        this.citizenClarificationForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.isSubmittingCitizenClarification = true;

    const clarificationResponse = this.citizenClarificationForm.get('clarificationResponse')?.value || '';

    this.infoRequestService.respondClarification(this.selectedRequest.id, clarificationResponse).subscribe({
      next: () => {
        this.isSubmittingCitizenClarification = false;
        this.showCitizenClarificationModal = false;
        this.loadCitizenRequests();
        Swal.fire('¡Aclaración enviada!', 'El sujeto obligado puede continuar con tu solicitud', 'success');
      },
      error: (error: any) => {
        this.isSubmittingCitizenClarification = false;
        Swal.fire('Error', error.error?.message || 'No se pudo enviar la aclaración', 'error');
      }
    });
  }

  // ==========================================
  // FORMULARIO DE REGISTRO
  // ==========================================
  // Formulario inicializado directamente
  citizenRegisterForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, strongPasswordValidator()]],
    passwordConfirmation: ['', [Validators.required]]
  }, {
    validators: [
      matchFieldsValidator('password', 'passwordConfirmation')
    ]
  });
  
  onRegisterSubmit() {
    if (this.citizenRegisterForm.invalid) {
      Object.keys(this.citizenRegisterForm.controls).forEach(key => {
        this.citizenRegisterForm.get(key)?.markAsTouched();
      });
      return;
    }
    
    this.isRegistering = true;
    
    // Cast explícito del valor del formulario
    const formData = this.citizenRegisterForm.value as {
      email: string;
      password: string;
      passwordConfirmation: string;
    };
    
    this.authService.registerCitizen(formData).subscribe({
      next: (response: any) => {
        this.registrationSuccess = true;
        this.isRegistering = false;
        
        setTimeout(() => {
          this.showRegisterModal = false;
          this.registrationSuccess = false;
          this.citizenRegisterForm.reset();
        }, 3000);
      },
      error: (error: any) => {
        this.isRegistering = false;
        Swal.fire('Error', error.error?.message || 'Error al registrarse. Intenta de nuevo.', 'error');
      }
    });
  }

  toggleSubject(subjectId: string) {
    if (this.expandedSubjectId() === subjectId) {
      this.expandedSubjectId.set(null);
      this.expandedFractionId.set(null);
    } else {
      this.expandedSubjectId.set(subjectId);
      this.expandedFractionId.set(null);
    }
  }

  toggleFraction(fractionId: string) {
    this.expandedFractionId.set(
      this.expandedFractionId() === fractionId ? null : fractionId
    );
  }

  getGroupedByFraction(documents: any[]): { fraction: any; docs: any[] }[] {
    const map = new Map<string, { fraction: any; docs: any[] }>();
    for (const doc of documents) {
      const fId = doc.documentType.profile.id;
      if (!map.has(fId)) {
        map.set(fId, { fraction: doc.documentType.profile, docs: [] });
      }
      map.get(fId)!.docs.push(doc);
    }
    return Array.from(map.values());
  }
  
  // Helpers para validación

  getQuarterMonths(): { label: string; period: string }[] {
    const q = this.defaultQuarter();
    const y = this.defaultYear();
    if (!q || !y) return [];

    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    const startMonth = (q - 1) * 3;
    return [0, 1, 2].map(i => ({
      label: `${monthNames[startMonth + i]} ${y}`,
      period: `${y}-${String(startMonth + i + 1).padStart(2, '0')}`,
    }));
  }


  getPasswordErrors(): string[] {
    const errors: string[] = [];
    const passwordControl = this.citizenRegisterForm.get('password');
    
    if (passwordControl?.hasError('strongPassword')) {
      const validationErrors = passwordControl.errors?.['strongPassword'];
      if (!validationErrors.hasUpperCase) errors.push('1 letra mayúscula');
      if (!validationErrors.hasLowerCase) errors.push('1 letra minúscula');
      if (!validationErrors.hasNumeric) errors.push('1 número');
      if (!validationErrors.hasSpecialChar) errors.push('1 carácter especial (@#$%&*(),.¿?={})');
      if (!validationErrors.isValidLength) errors.push('Mínimo 8 caracteres');
    }
    
    return errors;
  }
   
  passwordsDontMatch(): boolean {
    return this.citizenRegisterForm.hasError('fieldsNotMatch') && 
           this.citizenRegisterForm.get('passwordConfirmation')?.touched || false;
  }

  // TERMINA REGISTRO

  // Multi-select de fracciones
  selectedProfileIds = signal<string[]>([]);

  // Admin (Agregado 'audit' al tipo para evitar error de comparación)
  adminTab = signal<'dashboard' | 'users' | 'profiles' | 'audit' | 'requests' | 'reports'>('dashboard');
  dashboardView: 'incomplete' | 'pending' | 'verified' = 'incomplete';
  complianceStats = signal<ComplianceStats | null>(null);
  showNonCompliant = false;
  expandedUserId: string | null = null;
  reviewingUserId: string | null = null;
  reviewUserChecklist = signal<any>(null);
  // Reporte de Cumplimiento
  complianceReport = signal<any>(null);
  reportYear = signal<number>(new Date().getFullYear());
  reportQuarter = signal<number>(Math.ceil((new Date().getMonth() + 1) / 3));
  reportLoading = signal(false);
  reportYears = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

  loadComplianceReport() {
    this.reportLoading.set(true);
    this.dashboardService.getComplianceReport(this.reportYear(), this.reportQuarter()).subscribe({
      next: (data) => {
        this.complianceReport.set(data);
        this.reportLoading.set(false);
      },
      error: () => {
        this.reportLoading.set(false);
      }
    });
  }

  getGaugeColor(percent: number): string {
    if (percent >= 76) return '#22c55e';
    if (percent >= 51) return '#f59e0b';
    return '#ef4444';
  }

  getGaugeStyle(percent: number): string {
    const color = this.getGaugeColor(percent);
    return `conic-gradient(${color} ${percent * 3.6}deg, #e5e7eb ${percent * 3.6}deg)`;
  }

  getGaugeTextColor(percent: number): string {
    if (percent >= 76) return 'text-green-600';
    if (percent >= 51) return 'text-yellow-600';
    return 'text-red-600';
  }

  // Búsqueda usuarios
  searchTerm = signal('');
  editingUserId: string | null = null;
  filteredUsers = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const users = this.userService.users();
    return term ? users.filter(u => u.fullName.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)) : users;
  });
  totalUsers = computed(() => this.userService.users().length);
  usersWithProfiles = computed(() => this.userService.users().filter(u => u.profiles && u.profiles.length > 0).length);
  usersPending = computed(() => this.totalUsers() - this.usersWithProfiles());


  profileTree = computed(() => {
    const all = this.allProfiles().filter(p => p.isActive !== false);
    const map = new Map<string | null, any[]>();
    
    for (const p of all) {
      const key = p.parentId || null;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }

    const result: { profile: any; level: number; hasChildren: boolean }[] = [];
    
    const addChildren = (parentId: string | null, level: number) => {
      const children = (map.get(parentId) || []).sort((a, b) =>         
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      for (const child of children) {
        const grandchildren = map.get(child.id) || [];
        result.push({ profile: child, level, hasChildren: grandchildren.length > 0 });
        addChildren(child.id, level + 1);
      }
    };

    addChildren(null, 0);
    return result;
  });

  // Profiles
  profiles = signal<Profile[]>([]);
  selectedProfileId = signal<string | null>(null);
  editingProfileId: string | null = null;
  editingDocTypeId: string | null = null;
  inheritedDocs = signal<any[]>([]);

  defaultQuarter = signal<number | null>(null);
  defaultYear = signal<number | null>(null);

  // Paginador de Usuarios
  usersPage = signal(1);
  usersPageSize = signal(10);
  usersPageSizes = [5, 10, 25, 50, 100];

  paginatedUsers = computed(() => {
    const all = this.filteredUsers();
    const start = (this.usersPage() - 1) * this.usersPageSize();
    return all.slice(start, start + this.usersPageSize());
  });

  usersTotalPages = computed(() => Math.ceil(this.filteredUsers().length / this.usersPageSize()));

  onUsersPageSizeChange(size: number) {
    this.usersPageSize.set(Number(size));
    this.usersPage.set(1);
  }

  // Paginador de Fracciones
  profilesPage = signal(1);
  profilesPageSize = signal(10);
  profilesPageSizes = [5, 10, 25, 50, 100];

  activePeriodLabel = computed(() => {
    const q = this.defaultQuarter();
    const y = this.defaultYear();
    if (!q || !y) return null;
    return `${y}-T${q}`;
  });

  paginatedProfiles = computed(() => {
    const all = this.allProfiles();
    const start = (this.profilesPage() - 1) * this.profilesPageSize();
    return all.slice(start, start + this.profilesPageSize());
  });

  profilesTotalPages = computed(() => Math.ceil(this.allProfiles().length / this.profilesPageSize()));

  onProfilesPageSizeChange(size: number) {
    this.profilesPageSize.set(Number(size));
    this.profilesPage.set(1);
  }

  aiEnabled = signal(true);

  loadAiStatus() {
    this.settingsService.getAiEnabled().subscribe({
      next: (enabled) => this.aiEnabled.set(enabled),
    });
  }

  toggleAi() {
    const newValue = !this.aiEnabled();
    this.settingsService.setAiEnabled(newValue).subscribe({
      next: () => {
        this.aiEnabled.set(newValue);
        Swal.fire({
          icon: 'info',
          title: newValue ? 'IA Activada' : 'IA Desactivada',
          text: newValue ? 'El auto-tagging y búsqueda semántica están activos.' : 'Las operaciones serán más rápidas sin procesamiento de IA.',
          timer: 2000,
          showConfirmButton: false,
        });
      },
    });
  }

  // Citizen checklist
  citizenChecklist = signal<any>(null);
  citizenProgress = computed(() => {
    const data = this.citizenChecklist();
    if (!data?.checklist?.length) return 0;
    const req = data.checklist.filter((c: any) => c.isRequired);
    if (!req.length) return 100;
    const valid = req.filter((c: any) => c.uploaded && !c.isExpired && c.status !== 'REJECTED' && c.status !== 'REQUIRES_REUPLOAD').length;
    return Math.round((valid / req.length) * 100);
  });

  // Portal Público (CORREGIDOS A SIGNALS)
  publicSearchTerm = signal('');
  selectedPublicPeriod = signal('');
  selectedPublicYear = signal<number>(new Date().getFullYear()); 
  selectedPublicQuarter = signal<string>(''); 
  selectedPublicSubject = signal('');
  selectedPublicFraction = signal('');
  showAdvancedFilters = false;

  // CHATBOT CIUDADANO
  chatOpen = false;
  chatMessages = signal<{role: 'user' | 'bot'; text: string; results?: any[]; tags?: string[]}[]>([
    { role: 'bot', text: '¡Hola! Soy el asistente de transparencia! Dime qué información buscas o elige una de las opciones de abajo.' }
  ]);
  chatInput = '';
  chatLoading = signal(false);
  chatSuggestions = ['Presupuesto', 'Obra pública', 'Nómina', 'Contratos'];

  isLoadingPublic = signal(false);
  publicStats = signal<any>(null);
  publicData = signal<any[]>([]);
  filteredPublicData = signal<any[]>([]);
  availablePeriods = signal<string[]>([]);
  availableYears = signal<number[]>([]); 
  publicSubjects = signal<any[]>([]);
  publicFractions = signal<any[]>([]);

  // ========== ALIAS PARA COMPATIBILIDAD CON EL HTML ==========
  publicPeriods = computed(() => this.availablePeriods());
  allProfiles = computed(() => this.profiles());
  usersWithFiles = computed(() => this.usersWithProfiles());
  selectedProfile = computed(() => this.profiles().find(p => p.id === this.selectedProfileId()));
  checklistProgress = computed(() => this.citizenProgress());
  completedDocs = computed(() => this.citizenChecklist()?.checklist?.filter((c: any) => c.status === 'VERIFIED').length || 0);
  totalDocs = computed(() => this.citizenChecklist()?.checklist?.length || 0);
  checklistStages = computed(() => this.citizenChecklist()?.stages || []);
  explorerTotalDocs = computed(() => {
    return this.filteredPublicData().reduce((sum, g) => sum + g.documents.length, 0);
  });

  // Forms
  registerForm = this.fb.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['123456', [Validators.required, Validators.minLength(6)]],
    documentUrl: [''],
    role: ['OBLIGATED_SUBJECT'],
  });

  profileForm = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    parentId: [''],
    isActive: [true],
  });

  setDefaultPeriod() {
    const q = this.reportQuarter();
    const y = this.reportYear();

    this.settingsService.setActivePeriod(Number(q), Number(y)).subscribe({
      next: (res) => {
        this.defaultQuarter.set(res.quarter);
        this.defaultYear.set(res.year);
        this.selectedPeriod = `${res.year}-T${res.quarter}`;
        Swal.fire('Información', `Periodo fijado para TODOS los usuarios: T${res.quarter} del ${res.year}`, 'info');
      },
      error: () => Swal.fire('Error', 'No se pudo guardar el periodo', 'error'),
    });
  }

  docTypeForm = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    isRequired: [true],
    isPublic: [true],
    hasExpiration: [false],
    expirationDays: [null as number | null],
    order: [0],
    periodicity: ['TRIMESTRAL'],
  });

  constructor() {    
    this.loadPublicData();
    this.loadExplorerData()   
  }

  ngOnInit() {
    // Siempre cargar datos públicos al inicio
    this.loadPublicData();
    this.loadObligatedSubjects();
        
    // Si hay token, recuperar sesión
    const token = localStorage.getItem('access_token');
    if (token) {
      this.userService.getProfile().subscribe({
        next: (profile) => {
          this.currentUserProfile = profile;
          this.currentUserRole = profile.role;
          
          // Cargar datos según el rol
          if (this.currentUserRole === 'CITIZEN') {
            this.loadCitizenRequests();
          } else if (this.currentUserRole === 'ADMIN') {
            this.loadObligatedRequests();
            this.loadUsers();
            this.loadProfiles();
            this.loadComplianceStats();            
          } else if (this.currentUserRole === 'OBLIGATED_SUBJECT' || this.currentUserRole === 'ADMINISTRATIVE_AREA') {
            this.loadMyChecklist();
            this.loadObligatedRequests();
            this.loadComplianceStats();          
          } else if (this.currentUserRole === 'OFFICIAL') {
            this.loadUsers();
            this.loadComplianceStats();
          } else if (this.currentUserRole === 'OBLIGATED_SUBJECT') {
            this.loadMyChecklist();
            this.loadObligatedRequests();
          }
          this.loadActivePeriod();
          this.loadAiStatus();

          this.showExtensionModal = false;
          this.showResponseModal = false;
          this.showClarificationModal = false;
          this.selectedRequest = null;
        },
        error: () => {
          localStorage.removeItem('access_token');
          this.currentUserRole = '';
        }
      });
    }
  }

  // ====== PORTAL PÚBLICO ======
  loadPublicData() {
    this.isLoadingPublic.set(true);

    // 1. Cargar periodos
    this.publicService.getAvailablePeriods().subscribe({
      next: periods => {
        console.log('✅ Periodos cargados:', periods.length);
        this.availablePeriods.set(periods);
        
        // Extraer años únicos
        const years = [...new Set(periods.map(p => parseInt(p.split('-')[0])))].sort((a, b) => b - a);
        this.availableYears.set(years);
        
        if (years.length > 0) {
          this.selectedPublicYear.set(years[0]);
        }
      },
      error: (err) => console.error('❌ Error periodos:', err)
    });

    // 2. Cargar sujetos obligados
    this.publicService.getObligatedSubjects().subscribe({
      next: (subjects) => {
        this.publicSubjects.set(subjects);
      },
      error: (err) => console.error('❌ Error sujetos:', err)
    });

    // 3. Cargar fracciones
    this.publicService.getFractions().subscribe({
      next: (fractions) => {
        this.publicFractions.set(fractions);
      },
      error: (err) => console.error('❌ Error fracciones:', err)
    });

    // 4. Cargar estadísticas
    this.publicService.getStats().subscribe({
      next: stats => {
        this.publicStats.set(stats);
      },
      error: (err) => console.error('❌ Error stats:', err)
    });

    // 5. Cargar datos de transparencia
    this.publicService.getTransparencyData().subscribe({
      next: (data) => {
        this.publicData.set(data);
        this.filterPublicData();
        this.isLoadingPublic.set(false);
      },
      error: (err) => {
        console.error('❌ Error transparencia:', err);
        this.isLoadingPublic.set(false);
      }
    });
  }

  filterPublicData() {
    let data = this.publicData();
    const searchLower = this.publicSearchTerm().toLowerCase(); 

    if (searchLower) {
      data = data.filter(group => {
        const nameMatch = group.subject.name.toLowerCase().includes(searchLower);
        const fractionMatch = group.subject.fractionNames?.toLowerCase().includes(searchLower);
        const docMatch = group.documents.some((d: any) => 
          d.documentType.name.toLowerCase().includes(searchLower) ||
          d.period?.toLowerCase().includes(searchLower)
        );
        return nameMatch || fractionMatch || docMatch;
      });
    }

    if (this.selectedPublicPeriod()) { 
      data = data.map(group => ({
        ...group,
        documents: group.documents.filter((d: any) => d.period === this.selectedPublicPeriod())
      })).filter(group => group.documents.length > 0);
    }

    if (this.selectedPublicSubject()) { 
      data = data.filter(group => group.subject.id === this.selectedPublicSubject());
    }

    if (this.selectedPublicFraction()) { 
      data = data.filter(group => 
        group.subject.fractions?.some((f: any) => f.id === this.selectedPublicFraction())
      );
    }

    this.filteredPublicData.set(data);
  }

  clearSearch() {
    this.publicSearchTerm.set('');
    this.filterPublicData();
  }

  clearAllFilters() {
    this.publicSearchTerm.set('');
    this.selectedPublicPeriod.set('');
    this.selectedPublicSubject.set('');
    this.selectedPublicFraction.set('');
    this.filteredPublicData.set(this.publicData());
  }

  getDocIcon(name: string): string {
    const lower = name.toLowerCase();
    if (lower.includes('directorio')) return '📇';
    if (lower.includes('presupuesto') || lower.includes('gasto')) return '💰';
    if (lower.includes('contrato')) return '📝';
    if (lower.includes('acta')) return '📋';
    if (lower.includes('informe')) return '📊';
    if (lower.includes('reglamento') || lower.includes('ley')) return '⚖️';
    if (lower.includes('organigrama') || lower.includes('estructura')) return '🏛️';
    return '📄';
  }

  openDocument(doc: any) {
    if (doc.fileUrl) {
      window.open(doc.fileUrl, '_blank');
    }
  }

  // ====== HELPERS ======
  getCurrentPeriod(): string {
    // Fallback: periodo por defecto basado en fecha actual
    // El valor real se carga desde el backend en loadActivePeriod()
    const now = new Date();
    const q = Math.ceil((now.getMonth() + 1) / 3);
    return `${now.getFullYear()}-T${q}`;
  }

  loadActivePeriod() {
    this.settingsService.getActivePeriod().subscribe({
      next: (res) => {
        if (res) {
          this.defaultQuarter.set(res.quarter);
          this.defaultYear.set(res.year);
          this.selectedPeriod = `${res.year}-T${res.quarter}`;
        }
      },
      error: () => {
        // Silencioso: usa el fallback del reloj del sistema
      },
    });
  }

  getRoleLabel(role: string): string {
    const m: any = { 
      ADMIN: 'Administrador/a', 
      OBLIGATED_SUBJECT: 'Sujeto Obligado', 
      ADMINISTRATIVE_AREA: 'Área Administrativa',  // ← NUEVO
      CITIZEN: 'Ciudadano/a', 
      OFFICIAL: 'Funcionario' };
    return m[role] || role;
  }

  getRoleBadgeColor(role: string): string {
    const m: any = {
      ADMIN: '#6F36BF',
      OBLIGATED_SUBJECT: '#0F0C59',
      ADMINISTRATIVE_AREA: '#ff8ee3',  // ← NUEVO (rosa para diferenciarlo)
      CITIZEN: '#3B82F6',
      OFFICIAL: '#F28A2E'
    };
    return m[role] || '#666666';
  }

  getProfileNames(user: any): string {
    if (!user.profiles || user.profiles.length === 0) return 'Sin fracción';
    return user.profiles.map((p: any) => p.profile.name).join(', ');
  }

  isProfileSelected(profileId: string): boolean {
    return this.selectedProfileIds().includes(profileId);
  }

  toggleProfile(profileId: string): void {
    const current = this.selectedProfileIds();
    if (current.includes(profileId)) {
      this.selectedProfileIds.set(current.filter(id => id !== profileId));
    } else {
      this.selectedProfileIds.set([...current, profileId]);
    }
  }

  // ====== AUTH ======
  doLogin(email: string, pass: string) {
    this.userService.login(email, pass).subscribe({
      next: (res: any) => {
        if (res.user?.role) this.currentUserRole = res.user.role;
        
        if (this.currentUserRole === 'ADMIN') { 
          this.loadUsers(); 
          this.loadProfiles(); 
          this.loadComplianceStats();          
        } else if (this.currentUserRole === 'OBLIGATED_SUBJECT' || this.currentUserRole === 'ADMINISTRATIVE_AREA') {
          this.loadMyProfile();
          this.loadObligatedRequests();
          this.loadMyChecklist();          
        } else if (this.currentUserRole === 'CITIZEN') {
          this.loadMyProfile(); 
          this.loadCitizenRequests();          
        } else if (this.currentUserRole === 'OBLIGATED_SUBJECT') {
          this.loadMyProfile(); 
          this.loadObligatedRequests(); 
          this.loadMyChecklist();
        } else { 
          this.loadMyProfile(); 
          this.loadMyChecklist(); 
        }
        this.loadActivePeriod();
      },
      error: () => Swal.fire('Error', 'Credenciales incorrectas', 'error'),
    });
  }

  doLogout() {
    this.userService.logout();
    this.currentUserRole = '';
    this.currentUserProfile = null;
    this.complianceStats.set(null);
    this.profiles.set([]);
    this.citizenChecklist.set(null);
    this.reviewUserChecklist.set(null);
    this.currentView.set('public');
    this.chatOpen = false;
    this.cdr.detectChanges();
  }

  selectYear(year: number) {
    this.selectedPublicYear.set(year);
    this.selectedPublicQuarter.set(''); // Reset trimestre
    this.updatePeriodFilter();
  }

  // 👈 CORRECCIÓN PRINCIPAL (Error NG7/NG5):
  // Cambiamos el tipo a "string | number" para aceptar el número que envía el HTML
  selectQuarter(quarter: string | number) {
    const qStr = quarter.toString(); // Forzamos string
    this.selectedPublicQuarter.set(qStr);
    this.updatePeriodFilter();
  }

  updatePeriodFilter() {
    const year = this.selectedPublicYear();
    const quarter = this.selectedPublicQuarter();
    
    if (!quarter) {
      // Todo el año: buscar todos los trimestres de ese año
      this.selectedPublicPeriod.set(''); // Dejar vacío para buscar manualmente
      this.filterPublicDataByYear(year);
    } else {
      // Trimestre específico: formato "2024-T1"
      this.selectedPublicPeriod.set(`${year}-${quarter}`);
      this.filterPublicData();
    }
  }

  filterPublicDataByYear(year: number) {
    let data = this.publicData();
    const searchLower = this.publicSearchTerm().toLowerCase();

    // Filtrar por año (todos los trimestres)
    data = data.map(group => ({
      ...group,
      documents: group.documents.filter((d: any) => 
        d.period && d.period.startsWith(year.toString())
      )
    })).filter(group => group.documents.length > 0);

    // Aplicar búsqueda de texto
    if (searchLower) {
      data = data.filter(group => {
        const nameMatch = group.subject.name.toLowerCase().includes(searchLower);
        const fractionMatch = group.subject.fractionNames?.toLowerCase().includes(searchLower);
        const docMatch = group.documents.some((d: any) => 
          d.documentType.name.toLowerCase().includes(searchLower)
        );
        return nameMatch || fractionMatch || docMatch;
      });
    }

    // Aplicar filtros de sujeto y fracción
    if (this.selectedPublicSubject()) {
      data = data.filter(group => group.subject.id === this.selectedPublicSubject());
    }

    if (this.selectedPublicFraction()) {
      data = data.filter(group => 
        group.subject.fractions?.some((f: any) => f.id === this.selectedPublicFraction())
      );
    }

    this.filteredPublicData.set(data);
  }

  // ====== ADMIN METHODS ======
  switchTab(tab: 'dashboard' | 'users' | 'profiles' | 'requests'| 'audit') {
    this.adminTab.set(tab);
    if (tab === 'dashboard') this.loadComplianceStats();
    if (tab === 'users') this.loadUsers();
    if (tab === 'profiles') this.loadProfiles();
    if (tab === 'audit') this.loadAuditLogs();
    if (tab === 'requests') this.loadObligatedRequests();
  }

  loadUsers() { this.userService.getUsers().subscribe(); }
  loadProfiles() { this.profileService.getAll().subscribe({ next: p => this.profiles.set(p) }); }
  
  loadComplianceStats() {
    const y = this.defaultYear();
    const q = this.defaultQuarter();
    this.dashboardService.getComplianceStats(y ?? undefined, q ?? undefined).subscribe({
      next: s => this.complianceStats.set(s),
    });
  }
  
  loadMyProfile() { this.userService.getProfile().subscribe({ next: u => this.currentUserProfile = u }); }
  // loadCurrentUserProfile duplicado eliminado

  loadMyChecklist() {
    this.userDocService.getMyChecklist(this.selectedPeriod || undefined).subscribe({
      next: d => this.citizenChecklist.set(d),
    });
  }

  toggleMissingDocs(id: string) { this.expandedUserId = this.expandedUserId === id ? null : id; }

  loadUserReview(userId: string, userName?: string) {
    if (this.reviewingUserId === userId && this.showUserReviewModal) {
      this.showUserReviewModal = false;
      this.reviewingUserId = null;
      this.reviewUserChecklist.set(null);
      return;
    }
    this.reviewingUserId = userId;
    this.reviewingUserName = userName || '';
    this.userDocService.getUserChecklist(userId, this.selectedPeriod || undefined).subscribe({
      next: d => {
        this.reviewUserChecklist.set(d);
        this.showUserReviewModal = true;
      }
    });
  }

  getReviewStages(): any[] { return this.reviewUserChecklist()?.stages || []; }
  getReviewDocsByStage(stage: number): any[] { return (this.reviewUserChecklist()?.checklist || []).filter((c: any) => c.stage === stage); }

  getStatusColor(status: string): string {
    const m: any = { VERIFIED: '#28a745', REJECTED: '#dc3545', UPLOADED: '#007bff', REQUIRES_REUPLOAD: '#fd7e14', PENDING: '#6c757d' };
    return m[status] || '#6c757d';
  }

  getStatusLabel(status: string): string {
    const labels: any = {
      'VERIFIED': '✅ Verificado', 
      'REJECTED': '❌ Rechazado', 
      'UPLOADED': '📤 Pendiente de revisión', 
      'REQUIRES_REUPLOAD': '🔄 Resubir', 
      'PENDING': '⏳ Respuesta Pendiente',
      'IN_PROGRESS': 'En Proceso',
      'CLARIFICATION_REQUESTED': 'Requiere Aclaración',
      'EXTENDED': 'Prórroga',
      'ANSWERED': 'Respondida',
      'ANSWERED_LATE': 'Respondida (Fuera de Tiempo)',
      'EXPIRED': 'Vencida'
    };
    return labels[status] || status;
  }

  getChecklistColor(item: any): string {
    if (item.isExpired) return '#dc3545';
    if (item.status === 'REJECTED' || item.status === 'REQUIRES_REUPLOAD') return '#dc3545';
    if (item.status === 'VERIFIED') return '#28a745';
    if (item.uploaded) return '#007bff';
    return item.isRequired ? '#dc3545' : '#ffc107';
  }

  getChecklistIcon(item: any): string {
    if (item.isExpired) return '⏰';
    if (item.status === 'VERIFIED') return '✅';
    if (item.status === 'REJECTED') return '❌';
    if (item.status === 'REQUIRES_REUPLOAD') return '🔄';
    if (item.uploaded) return '📤';
    return item.isRequired ? '🔴' : '🟡';
  }

  getChecklistByStage(stage: number): any[] { return (this.citizenChecklist()?.checklist || []).filter((c: any) => c.stage === stage); }

  getStageProgress(stage: number): number {
    const docs = this.getChecklistByStage(stage).filter((c: any) => c.isRequired);
    if (!docs.length) return 100;
    const valid = docs.filter((c: any) => c.uploaded && !c.isExpired && c.status !== 'REJECTED' && c.status !== 'REQUIRES_REUPLOAD').length;
    return Math.round((valid / docs.length) * 100);
  }

  verifyDocument(id: string) {
    Swal.fire({ title: '¿Aceptar?', icon: 'question', showCancelButton: true, confirmButtonColor: '#28a745', confirmButtonText: '✅ Aceptar' }).then(r => {
      if (r.isConfirmed) {
        this.userDocService.updateStatus(id, { status: 'VERIFIED' }).subscribe({
          next: () => { Swal.fire('¡Verificado!', 'El documento será visible en el portal público.', 'success'); this.refreshReview(); },
          error: err => Swal.fire('Error', err.error?.message || 'Error', 'error'),
        });
      }
    });
  }

  rejectDocument(id: string) {
    Swal.fire({
      title: 'Rechazar', input: 'textarea', inputLabel: 'Motivo (visible al sujeto obligado)',
      inputValidator: v => v ? null : 'Debe indicar un motivo',
      showCancelButton: true, confirmButtonColor: '#D92B2B', confirmButtonText: '❌ Rechazar',
    }).then(r => {
      if (r.isConfirmed) {
        this.userDocService.updateStatus(id, { status: 'REJECTED', rejectionReason: r.value }).subscribe({
          next: () => { Swal.fire('Rechazado', '', 'info'); this.refreshReview(); },
          error: err => Swal.fire('Error', err.error?.message || 'Error', 'error'),
        });
      }
    });
  }

  requestReupload(id: string) {
    Swal.fire({
      title: 'Solicitar resubida', input: 'textarea', inputLabel: 'Motivo (opcional)',
      inputPlaceholder: 'Ej. Documento ilegible, información desactualizada...',
      showCancelButton: true, confirmButtonColor: '#ffc107', confirmButtonText: '🔄 Solicitar',
    }).then(r => {
      if (r.isConfirmed) {
        this.userDocService.requestReupload(id, r.value).subscribe({
          next: () => { Swal.fire('Solicitado', 'El sujeto obligado podrá subir de nuevo.', 'info'); this.refreshReview(); },
          error: err => Swal.fire('Error', err.error?.message || 'Error', 'error'),
        });
      }
    });
  }

  private refreshReview() {
    this.loadComplianceStats();
    if (this.reviewingUserId) {
      this.userDocService.getUserChecklist(this.reviewingUserId, this.selectedPeriod || undefined).subscribe({ next: d => this.reviewUserChecklist.set(d) });
    }
  }

  // ====== USER CRUD ======
  editUser(user: any) {
    this.editingUserId = user.id;
    this.uploadSuccess = false;
    this.registerForm.get('password')?.clearValidators();
    this.registerForm.get('password')?.updateValueAndValidity();
    this.registerForm.patchValue({
      fullName: user.fullName,
      email: user.email,
      password: '',
      documentUrl: user.documentUrl,
      role: user.role || 'OBLIGATED_SUBJECT',
    });
    const profileIds = user.profiles?.map((p: any) => p.profileId) || [];
    this.selectedProfileIds.set(profileIds);
    if (this.adminTab() !== 'users') this.adminTab.set('users');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit() {
    this.editingUserId = null;
    this.uploadSuccess = false;
    this.selectedProfileIds.set([]);
    this.registerForm.get('password')?.setValidators([Validators.required, Validators.minLength(6)]);
    this.registerForm.get('password')?.updateValueAndValidity();
    this.registerForm.reset({ password: '123456', role: 'OBLIGATED_SUBJECT' });
  }

  onSubmit() {
    if (!this.registerForm.valid) return;
    const formData: any = { ...this.registerForm.value, profileIds: this.selectedProfileIds() };
    
    if (this.editingUserId) {
      Swal.fire({ title: '¿Guardar?', icon: 'question', showCancelButton: true, confirmButtonText: 'Guardar' }).then(r => {
        if (r.isConfirmed) {
          if (!formData.password) delete formData.password;
          this.userService.update(this.editingUserId!, formData).subscribe({
            next: () => { Swal.fire('¡Actualizado!', '', 'success'); this.cancelEdit(); this.loadUsers(); },
            error: err => Swal.fire('Error', err.message, 'error'),
          });
        }
      });
    } else {
      this.userService.create(formData).subscribe({
        next: () => { 
          Swal.fire({ position: 'top-end', icon: 'success', title: 'Registrado', showConfirmButton: false, timer: 1500 }); 
          this.cancelEdit();
          this.loadUsers(); 
        },
        error: err => Swal.fire('Error', err.message, 'error'),
      });
    }
  }

  deleteUser(id: string, name: string) {
    Swal.fire({ title: `¿Eliminar a ${name}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#D92B2B', confirmButtonText: 'Eliminar' }).then(r => {
      if (r.isConfirmed) this.userService.delete(id).subscribe({ next: () => { Swal.fire('Eliminado', '', 'success'); this.loadUsers(); } });
    });
  }

  // ====== PROFILE CRUD (SINCRONIZADO CON HTML) ======
  onProfileSubmit() { this.onSubmitProfile(); }
  cancelProfileEdit() { this.cancelEditProfile(); }

  onSubmitProfile() {
    if (!this.profileForm.valid) return;
    const data: any = { ...this.profileForm.value };
    if (!data.parentId) data.parentId = null;

    if (this.editingProfileId) {
      this.profileService.update(this.editingProfileId, data).subscribe({
        next: () => { Swal.fire('¡Actualizado!', '', 'success'); this.cancelEditProfile(); this.loadProfiles(); },
        error: err => Swal.fire('Error', err.error?.message || 'Error', 'error'),
      });
    } else {
      this.profileService.create(data).subscribe({
        next: () => { Swal.fire({ position: 'top-end', icon: 'success', title: 'Fracción creada', showConfirmButton: false, timer: 1500 }); this.profileForm.reset({ parentId: '' }); this.loadProfiles(); },
        error: err => Swal.fire('Error', err.error?.message || 'Error', 'error'),
      });
    }
  }

  editProfile(p: Profile) {
    this.editingProfileId = p.id;
    this.profileForm.patchValue({
      name: p.name,
      description: p.description,
      parentId: p.parentId || '',
      isActive: p.isActive !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEditProfile() { this.editingProfileId = null; this.profileForm.reset({ parentId: '', isActive: true }); }

  deleteProfile(id: string, name: string) {
    Swal.fire({
      title: `¿Eliminar "${name}"?`,
      text: 'Se eliminarán sus obligaciones propias. Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#D92B2B',
      confirmButtonText: 'Eliminar'
    }).then(r => {
      if (r.isConfirmed) {
        this.profileService.delete(id).subscribe({
          next: () => {
            Swal.fire('Eliminado', '', 'success');
            // Si la fracción eliminada era la seleccionada, limpiamos la selección
            if (this.selectedProfileId() === id) {
              this.selectedProfileId.set(null);
              this.inheritedDocs.set([]);
            }
            this.loadProfiles();
          },
          error: err => Swal.fire('Error', err.error?.message || 'Error al eliminar', 'error')
        });
      }
    });
  }

  revokeVerification(userDocumentId: string) {
    if (!userDocumentId) return;
    Swal.fire({
      title: '¿Revocar validación?',
      text: 'El documento volverá a estado "Requiere Re-subida"',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#D92B2B',
      confirmButtonText: 'Revocar',
      cancelButtonText: 'Cancelar',
    }).then(r => {
      if (r.isConfirmed) {
        this.userDocService.requestReupload(userDocumentId, 'Validación revocada por el administrador').subscribe({
          next: () => {
            Swal.fire({ icon: 'success', title: 'Revocado', timer: 1500, showConfirmButton: false });
            this.loadComplianceStats();
            if (this.reviewingUserId) {
              this.loadUserReview(this.reviewingUserId);
            }
          },
          error: () => Swal.fire('Error', 'No se pudo revocar', 'error'),
        });
      }
    });
  }

  selectProfile(profileId: string) {
    if (this.selectedProfileId() === profileId) {
      this.selectedProfileId.set(null);
      this.inheritedDocs.set([]);
      this.cancelEditDocType();
      this.showObligationsModal = false;
      return;
    }
    this.selectedProfileId.set(profileId);
    this.cancelEditDocType();
    this.loadInheritedDocs(profileId);
    this.showObligationsModal = true;
  }

  loadInheritedDocs(profileId: string) {
    this.profileService.getFullDocumentTypes(profileId).subscribe({
      next: (data) => {
        const inherited = data.allDocs.filter((d: any) => d.stageProfileId !== profileId);
        this.inheritedDocs.set(inherited);
      },
      error: () => this.inheritedDocs.set([]),
    });
  }

  onOverrideChange(doc: any, event: any) {
    const isMandatory = event.target.checked;
    const profileId = this.selectedProfileId();

    if (!profileId) return;

    // Lógica de "Override": Si el valor es distinto al original del padre, se guarda en la DB
    if (isMandatory !== doc.originalIsRequired) {
      this.profileService.setOverride(profileId, doc.id, isMandatory).subscribe({
        next: () => this.loadInheritedDocs(profileId),
        error: () => Swal.fire('Error', 'No se pudo aplicar el cambio de herencia', 'error')
      });
    } else {
      // Si vuelve al valor original, eliminamos el "override" de la base de datos
      this.profileService.removeOverride(profileId, doc.id).subscribe({
        next: () => this.loadInheritedDocs(profileId)
      });
    }
  }

  // ====== DOCTYPE CRUD ======
  onDocTypeSubmit() { this.onSubmitDocType(); }

  onSubmitDocType() {
    const currentProfileId = this.selectedProfileId();

    if (!this.docTypeForm.valid || !currentProfileId) {
      return;
    }

    const data: any = { ...this.docTypeForm.value };
    
    // Limpieza de vigencia si no está marcada
    if (!data.hasExpiration) {
      data.expirationDays = null;
    }

    if (this.editingDocTypeId) {
      // ACTUALIZAR OBLIGACIÓN
      this.profileService.updateDocumentType(this.editingDocTypeId, data).subscribe({
        next: () => { 
          Swal.fire('¡Actualizado!', 'La obligación ha sido modificada', 'success'); 
          this.cancelEditDocType(); 
          this.loadProfiles(); 
        },
        error: err => Swal.fire('Error', err.error?.message || 'Error al actualizar', 'error'),
      });
    } else {
      // CREAR NUEVA OBLIGACIÓN
      this.profileService.addDocumentType(currentProfileId, data).subscribe({
        next: () => { 
          Swal.fire({ 
            position: 'top-end', 
            icon: 'success', 
            title: 'Obligación Agregada', 
            showConfirmButton: false, 
            timer: 1500 
          }); 
          this.docTypeForm.reset({ isRequired: true, isPublic: true, hasExpiration: false, order: 0 }); 
          this.loadProfiles(); 
        },
        error: err => Swal.fire('Error', err.error?.message || 'Error al agregar', 'error'),
      });
    }
  }

  uploadUserPhoto(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    // Mostrar estado de carga
    this.isUploading = true;
    Swal.fire({ title: 'Subiendo archivo...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    const formData = new FormData();
    formData.append('file', file);

    // Usamos el endpoint de storage que ya tienes configurado
    this.http.post<any>('/api/storage/upload', formData).subscribe({
      next: (res) => {
        // Patch al formulario para que el backend reciba la URL al guardar el usuario
        this.registerForm.patchValue({ documentUrl: res.url });
        this.uploadSuccess = true;
        this.isUploading = false;
        Swal.fire('¡Éxito!', 'Archivo cargado correctamente', 'success');
      },
      error: (err) => {
        this.isUploading = false;
        Swal.fire('Error', 'No se pudo subir el archivo. Verifique la conexión.', 'error');
      }
    });
  }

  editDocType(dt: any) {
    this.editingDocTypeId = dt.id;
    this.docTypeForm.patchValue({
      name: dt.name,
      isRequired: dt.isRequired,
      isPublic: dt.isPublic ?? true,
      hasExpiration: dt.hasExpiration || false,
      expirationDays: dt.expirationDays || null,
      order: dt.order || 0,
      periodicity: dt.periodicity || 'TRIMESTRAL',
    });
  }

  cancelEditDocType() {
    this.editingDocTypeId = null;
    this.docTypeForm.reset({
      isRequired: true,
      isPublic: true,
      hasExpiration: false,
      order: 0,
      periodicity: 'TRIMESTRAL',
    });
  }

  deleteDocType(dt: any) {
    Swal.fire({ title: `¿Eliminar "${dt.name}"?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#D92B2B', confirmButtonText: 'Eliminar' }).then(r => {
      if (r.isConfirmed) this.profileService.removeDocumentType(dt.id).subscribe({ next: () => { Swal.fire('Eliminado', '', 'success'); this.loadProfiles(); } });
    });
  }

  // ====== CITIZEN UPLOAD & CHECKLIST ======
  getStageItems(stage: number) { return this.getChecklistByStage(stage); }
  
  openUploadModal(item: any) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/pdf,image/*,application/xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/docx, application/vnd.openxmlformats-officedocument.wordprocessingml.document, application/txt, application/csv';
    fileInput.onchange = (e: any) => this.uploadCitizenDoc(e, item.documentTypeId);
    fileInput.click();
  }

  uploadCitizenDoc(event: any, documentTypeId: string, overridePeriod?: string) {
    const file = event.target.files[0];
    if (!file) return;
    Swal.fire({ title: 'Subiendo...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const fd = new FormData(); fd.append('file', file);
    this.http.post<any>('/api/storage/upload', fd).subscribe({
      next: res => {
        const payload: any = { documentTypeId, fileUrl: res.url };
        payload.period = overridePeriod || this.selectedPeriod;
        this.userDocService.uploadDocument(payload).subscribe({
          next: () => { Swal.fire({ icon: 'success', title: '¡Subido!', timer: 1500, showConfirmButton: false }); this.loadMyChecklist(); },
          error: err => Swal.fire('Error', err.error?.message || 'Error', 'error'),
        });
      },
      error: () => Swal.fire('Error', 'No se pudo subir.', 'error'),
    });
  }

  // ==========================================
  // MÉTODOS PARA SOLICITUDES (CITIZEN)
  // ==========================================

  openMonthlyUpload(item: any, monthPeriod: string) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/pdf,image/*,application/xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/txt,application/csv';
    fileInput.onchange = (e: any) => this.uploadCitizenDoc(e, item.documentTypeId, monthPeriod);
    fileInput.click();
  }
  
  loadCitizenRequests() {
    this.infoRequestService.getMyRequests().subscribe({
      next: (requests) => {
        this.citizenRequests.set(requests);
      },
      error: (error) => {
        console.error('Error al cargar solicitudes:', error);
      }
    });
  }

  // ✅ CORRECTO (usa publicService sin autenticación)
  loadObligatedSubjects() {
    this.publicService.getObligatedSubjects().subscribe({
      next: (subjects) => {
        this.obligatedSubjects.set(subjects);
        if (subjects.length > 0) {
          const singleSubject = subjects[0];
          // Asignamos el ID al formulario automáticamente
          this.newRequestForm.patchValue({ 
            obligatedSubjectId: singleSubject.id 
          });
        }
      },
      error: (err) => {
        console.error('❌ Error loading subjects:', err);
      }
    });
  }

  submitNewRequest() {
    if (this.newRequestForm.invalid) {
      Object.keys(this.newRequestForm.controls).forEach(key => {
        this.newRequestForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.isSubmittingRequest = true;

    const formData = this.newRequestForm.value as {
      obligatedSubjectId: string;
      requestText: string;
    };

    this.infoRequestService.createRequest(formData).subscribe({
      next: (response) => {
        this.isSubmittingRequest = false;
        this.showNewRequestModal = false;
        this.newRequestForm.reset();
        this.loadCitizenRequests(); // Recargar lista
        Swal.fire('¡Éxito!', 'Solicitud enviada. Folio: ' + response.folio, 'success');
      },
      error: (error) => {
        this.isSubmittingRequest = false;
        Swal.fire('Error', error.error?.message || 'Error al enviar la solicitud', 'error');
      }
    });
  }

  getPendingRequests() {
    return this.citizenRequests().filter(r => 
      ['PENDING', 'IN_PROGRESS', 'EXTENDED', 'CLARIFICATION_REQUESTED'].includes(r.status)
    );
  }

  getAnsweredRequests() {
    return this.citizenRequests().filter(r => 
      ['ANSWERED', 'ANSWERED_LATE'].includes(r.status)
    );
  }

  getRemainingTime(deadline: string): string {
    const now = new Date();
    const deadlineDate = new Date(deadline);
    const diff = deadlineDate.getTime() - now.getTime();

    if (diff <= 0) {
      return '⚠️ Plazo vencido';
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) {
      return `${days} día${days > 1 ? 's' : ''} y ${hours} hora${hours !== 1 ? 's' : ''}`;
    } else {
      return `${hours} hora${hours !== 1 ? 's' : ''}`;
    }
  }

  // ==========================================
  // MÉTODOS PARA SUJETO OBLIGADO
  // ==========================================

  loadObligatedRequests() {
    this.infoRequestService.getMyRequests().subscribe({
      next: (requests) => {
        this.obligatedRequests.set(requests);
      },
      error: (error) => {
        console.error('Error al cargar solicitudes:', error);
      }
    });
  }

  getObligatedPendingRequests() {
    return this.obligatedRequests().filter(r => 
      ['PENDING', 'IN_PROGRESS', 'EXTENDED', 'CLARIFICATION_REQUESTED'].includes(r.status)
    );
  }

  getObligatedAnsweredRequests() {
    return this.obligatedRequests().filter(r => 
      ['ANSWERED', 'ANSWERED_LATE'].includes(r.status)
    );
  }

  getObligatedExpiredRequests() {
    return this.obligatedRequests().filter(r => r.status === 'EXPIRED');
  }

  // MODAL: PRÓRROGA
  openExtensionModal(request: any) {
    this.selectedRequest = request;
    this.extensionForm.reset();
    this.showExtensionModal = true;
  }

  submitExtension() {
    if (this.extensionForm.invalid || !this.selectedRequest) {
      Object.keys(this.extensionForm.controls).forEach(key => {
        this.extensionForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.isSubmittingExtension = true;

    const justification = this.extensionForm.get('justification')?.value || '';

    this.infoRequestService.requestExtension(this.selectedRequest.id, justification).subscribe({
      next: () => {
        this.isSubmittingExtension = false;
        this.showExtensionModal = false;
        this.loadObligatedRequests();
        Swal.fire('¡Prórroga solicitada!', 'Se han agregado 5 días hábiles adicionales', 'success');
      },
      error: (error) => {
        this.isSubmittingExtension = false;
        Swal.fire('Error', error.error?.message || 'No se pudo solicitar la prórroga', 'error');
      }
    });
  }

  // MODAL: ACLARACIÓN
  openClarificationModal(request: any) {
    this.selectedRequest = request;
    this.clarificationForm.reset();
    this.showClarificationModal = true;
  }

  submitClarification() {
    if (this.clarificationForm.invalid || !this.selectedRequest) {
      Object.keys(this.clarificationForm.controls).forEach(key => {
        this.clarificationForm.get(key)?.markAsTouched();
      });
      return;
    }

    const clarificationText = this.clarificationForm.get('clarificationText')?.value || '';

    this.infoRequestService.requestClarification(this.selectedRequest.id, clarificationText).subscribe({
      next: () => {
        this.showClarificationModal = false;
        this.loadObligatedRequests();
        Swal.fire('¡Aclaración solicitada!', 'El ciudadano tiene 3 días para responder', 'success');
      },
      error: (error) => {
        Swal.fire('Error', error.error?.message || 'No se pudo solicitar aclaración', 'error');
      }
    });
  }

  // MODAL: RESPONDER
  openResponseModal(request: any) {
    this.selectedRequest = request;
    this.responseForm.reset();
    this.uploadedFileUrl = '';
    this.showResponseModal = true;
  }

  // 👈 CORRECCIÓN: Renombrado para coincidir con el HTML "onResponseFileSelected"
  onResponseFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    // Validar extensión
    const allowedExtensions = ['.png','.jpeg','.jpg','.pdf','.xls','.xlsx','.doc','.docx','.ppt','.pptx','.odt','.mp3','.mp4','.txt','.json','.csv'];
    const fileName = file.name.toLowerCase();
    const isAllowed = allowedExtensions.some(ext => fileName.endsWith(ext));

    if (!isAllowed) {
      Swal.fire('Error', 'Tipo de archivo no permitido', 'error');
      return;
    }

    this.isUploadingFile = true;
    const fd = new FormData();
    fd.append('file', file);

    this.http.post<any>('/api/storage/upload', fd).subscribe({
      next: (res) => {
        this.uploadedFileUrl = res.url;
        this.isUploadingFile = false;
        Swal.fire({ icon: 'success', title: 'Archivo cargado', timer: 1500, showConfirmButton: false });
      },
      error: () => {
        this.isUploadingFile = false;
        Swal.fire('Error', 'No se pudo subir el archivo', 'error');
      }
    });
  }

  submitResponse() {
    if (this.responseForm.invalid || !this.selectedRequest) {
      Object.keys(this.responseForm.controls).forEach(key => {
        this.responseForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.isSubmittingResponse = true;

    const data: any = {
      responseText: this.responseForm.get('responseText')?.value || ''
    };

    if (this.uploadedFileUrl) {
      data.responseFileUrl = this.uploadedFileUrl;
    }

    this.infoRequestService.respondRequest(this.selectedRequest.id, data).subscribe({
      next: () => {
        this.isSubmittingResponse = false;
        this.showResponseModal = false;
        this.loadObligatedRequests();
        Swal.fire('¡Respuesta enviada!', 'El ciudadano podrá ver tu respuesta', 'success');
      },
      error: (error) => {
        this.isSubmittingResponse = false;
        Swal.fire('Error', error.error?.message || 'No se pudo enviar la respuesta', 'error');
      }
    });
  }

  // ==========================================
  // EDICIÓN DE TAGS (FRACCIONES / OBLIGACIONES)
  // ==========================================
  startEditTags(id: string, type: 'profile' | 'docType', currentTags: string[]) {
    this.editingTagsId = id;
    this.editingTagsType = type;
    this.editingTagsValue = (currentTags || []).join(', ');
  }

  cancelEditTags() {
    this.editingTagsId = null;
    this.editingTagsType = null;
    this.editingTagsValue = '';
  }

  saveEditTags() {
    if (!this.editingTagsId || !this.editingTagsType) return;

    const tags = this.editingTagsValue
      .split(',')
      .map((t: string) => t.trim())
      .filter((t: string) => t.length > 0);

    const obs = this.editingTagsType === 'profile'
      ? this.profileService.updateProfileTags(this.editingTagsId, tags)
      : this.profileService.updateDocTypeTags(this.editingTagsId, tags);

    obs.subscribe({
      next: () => {
        this.cancelEditTags();
        this.loadProfiles();
        if (this.selectedProfileId()) {
          this.loadInheritedDocs(this.selectedProfileId()!);
        }
        Swal.fire({ icon: 'success', title: 'Tags actualizados', timer: 1500, showConfirmButton: false });
      },
      error: () => Swal.fire('Error', 'No se pudieron actualizar los tags', 'error'),
    });
  }

  // ====== CHATBOT PÚBLICO ======
  toggleChat() {
    this.chatOpen = !this.chatOpen;
  }

  sendChat() {
    const query = this.chatInput.trim();
    if (!query || this.chatLoading()) return;

    // Agregar mensaje del usuario
    this.chatMessages.update(msgs => [...msgs, { role: 'user', text: query }]);
    this.chatInput = '';
    this.chatLoading.set(true);

    this.publicService.chatSearch(query).subscribe({
      next: (res) => {
        this.chatMessages.update(msgs => [...msgs, {
          role: 'bot',
          text: res.message,
          results: res.results,
          tags: res.tags
        }]);
        this.chatLoading.set(false);
      },
      error: () => {
        this.chatMessages.update(msgs => [...msgs, {
          role: 'bot',
          text: 'Lo siento, ocurrió un error al buscar. Intenta de nuevo en unos momentos.'
        }]);
        this.chatLoading.set(false);
      }
    });
  }

  sendSuggestion(suggestion: string) {
    this.chatInput = suggestion;
    this.sendChat();
  }

  openChatDocument(fileUrl: string) {
    if (fileUrl) {
      // Creamos un link invisible
      const link = document.createElement('a');
      link.href = fileUrl;
      
      // Extraemos el nombre del archivo de la URL
      const fileName = fileUrl.split('/').pop() || 'documento.xlsx';
      
      // Forzamos la descarga
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      
      // Limpiamos el DOM
      document.body.removeChild(link);
    }
  }

}