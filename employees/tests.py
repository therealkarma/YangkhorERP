import tempfile
from pathlib import Path

from django.contrib.auth.models import User
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIRequestFactory, force_authenticate

from .views import (
    DocumentCreateView,
    DocumentDeleteView,
    DocumentListView,
    MoMCreateView,
    MoMDeleteView,
    MoMListView,
    MoMUpdateView,
    ProjectCreateView,
    ProjectDeleteView,
    ProjectListView,
    ProjectUpdateView,
    SubProjectCreateView,
    SubProjectDeleteView,
    SubProjectListView,
    SubProjectUpdateView,
    safe_user_upload_path,
)


class SafeUserUploadPathTests(SimpleTestCase):
    def setUp(self):
        self.media_root = tempfile.TemporaryDirectory()
        self.addCleanup(self.media_root.cleanup)
        self.settings_override = override_settings(MEDIA_ROOT=self.media_root.name)
        self.settings_override.enable()
        self.addCleanup(self.settings_override.disable)

    def test_allows_path_inside_user_directory(self):
        path = safe_user_upload_path(42, 'documents/report.pdf')

        self.assertEqual(path, Path(self.media_root.name) / 'user_uploads' / '42' / 'documents' / 'report.pdf')

    def test_rejects_parent_traversal(self):
        self.assertIsNone(safe_user_upload_path(42, '..\\43\\private.pdf'))

    def test_rejects_sibling_directory_prefix(self):
        self.assertIsNone(safe_user_upload_path(42, '..\\42-other\\private.pdf'))

    def test_rejects_absolute_paths(self):
        self.assertIsNone(safe_user_upload_path(42, str(Path(self.media_root.name) / 'outside.pdf')))


class ProtectedEndpointTests(SimpleTestCase):
    def test_sensitive_endpoints_reject_anonymous_requests(self):
        endpoints = (
            (DocumentListView, 'get'),
            (DocumentCreateView, 'post'),
            (DocumentDeleteView, 'delete'),
            (ProjectListView, 'get'),
            (ProjectCreateView, 'post'),
            (ProjectUpdateView, 'put'),
            (ProjectDeleteView, 'delete'),
            (SubProjectListView, 'get'),
            (SubProjectCreateView, 'post'),
            (SubProjectUpdateView, 'put'),
            (SubProjectDeleteView, 'delete'),
            (MoMListView, 'get'),
            (MoMCreateView, 'post'),
            (MoMUpdateView, 'put'),
            (MoMDeleteView, 'delete'),
        )
        factory = APIRequestFactory()

        for view, method in endpoints:
            with self.subTest(view=view.__name__, method=method):
                request = getattr(factory, method)('/')
                response = view.as_view()(request)
                self.assertEqual(response.status_code, 401)

    def test_authenticated_non_manager_cannot_mutate_projects(self):
        user = User(username='staff')
        endpoints = (
            (ProjectCreateView, 'post'),
            (ProjectDeleteView, 'delete'),
            (SubProjectCreateView, 'post'),
            (SubProjectDeleteView, 'delete'),
        )
        factory = APIRequestFactory()

        for view, method in endpoints:
            with self.subTest(view=view.__name__, method=method):
                request = getattr(factory, method)('/')
                force_authenticate(request, user=user)
                response = view.as_view()(request, **({'pk': 1} if method == 'delete' else {}))
                self.assertEqual(response.status_code, 403)
