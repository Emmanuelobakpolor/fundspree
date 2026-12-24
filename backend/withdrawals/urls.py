from django.urls import path
from .views import WithdrawalView, AdminWithdrawalView, AdminWithdrawalActionView

urlpatterns = [
    path('', WithdrawalView.as_view(), name='withdrawal-list-create'),
    path('admin/', AdminWithdrawalView.as_view(), name='admin-withdrawal-list'),
    path('admin/<int:withdrawal_id>/action/', AdminWithdrawalActionView.as_view(), name='admin-withdrawal-action'),
]
