import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'models.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;
  final String? code;
  final int? itemId;
  final String? itemName;
  final int? availableStock;

  const ApiException({
    required this.statusCode,
    required this.message,
    this.code,
    this.itemId,
    this.itemName,
    this.availableStock,
  });

  @override
  String toString() => message;
}

class ApiService {
  /// Passed at build/run time via:
  ///   flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
  ///   flutter build apk --debug --dart-define=API_BASE_URL=https://your-api.example.com
    static const String _rawBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000',
  );


  String get baseUrl => _rawBaseUrl.replaceAll(RegExp(r'/+$'), '');

  bool get isConfigured => baseUrl.isNotEmpty;

  String? resolveImageUrl(String? path) {
    if (path == null || path.isEmpty) return null;
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    if (!isConfigured) return null;
    return '$baseUrl${path.startsWith('/') ? path : '/$path'}';
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    if (!isConfigured) {
      throw const ApiException(
        statusCode: 0,
        code: 'MISSING_API_BASE_URL',
        message:
            'API_BASE_URL is not configured. Run with --dart-define=API_BASE_URL=https://your-backend-url',
      );
    }

    final uri = Uri.parse('$baseUrl$path');
    final headers = const {'Content-Type': 'application/json'};

    http.Response response;
    try {
      switch (method) {
        case 'GET':
          response = await http
              .get(uri, headers: headers)
              .timeout(const Duration(seconds: 10));
          break;
        case 'POST':
          response = await http
              .post(uri, headers: headers, body: jsonEncode(body ?? {}))
              .timeout(const Duration(seconds: 10));
          break;
        case 'PATCH':
          response = await http
              .patch(uri, headers: headers, body: jsonEncode(body ?? {}))
              .timeout(const Duration(seconds: 10));
          break;
        default:
          throw ApiException(
            statusCode: 0,
            message: 'Unsupported HTTP method: $method',
          );
      }
    } on TimeoutException {
      throw const ApiException(
        statusCode: 0,
        code: 'TIMEOUT',
        message:
            'The café server took too long to respond. Please check your connection and retry.',
      );
    } on SocketException {
      throw const ApiException(
        statusCode: 0,
        code: 'NETWORK_ERROR',
        message:
            'Cannot reach the café server. Make sure the backend is running and try again.',
      );
    } on http.ClientException {
      throw const ApiException(
        statusCode: 0,
        code: 'NETWORK_ERROR',
        message:
            'Network connection failed while talking to the café server.',
      );
    }

    Map<String, dynamic> decoded = {};
    if (response.body.isNotEmpty) {
      try {
        final raw = jsonDecode(response.body);
        if (raw is Map<String, dynamic>) {
          decoded = raw;
        }
      } catch (_) {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          throw ApiException(
            statusCode: response.statusCode,
            code: 'INVALID_RESPONSE',
            message:
                'Server returned an unexpected response (${response.statusCode}).',
          );
        }
      }
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      final serverMessage = decoded['error'];
      throw ApiException(
        statusCode: response.statusCode,
        code: decoded['code'] as String?,
        itemId: (decoded['itemId'] as num?)?.toInt(),
        itemName: decoded['itemName'] as String?,
        availableStock: (decoded['availableStock'] as num?)?.toInt(),
        message: (serverMessage is String && serverMessage.trim().isNotEmpty)
            ? serverMessage
            : 'Request failed with status ${response.statusCode}.',
      );
    }

    return decoded;
  }

  Future<List<MenuItem>> fetchMenu() async {
    final data = await _request('GET', '/api/menu');
    final items = (data['items'] as List<dynamic>?) ?? const [];
    return items
        .map((json) => MenuItem.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<MenuItem> updateItemAvailability(
    int id, {
    bool? isAvailable,
    int? stock,
  }) async {
    final payload = <String, dynamic>{};
    if (isAvailable != null) payload['isAvailable'] = isAvailable;
    if (stock != null) payload['stock'] = stock;

    final data = await _request(
      'PATCH',
      '/api/menu/$id/availability',
      body: payload,
    );
    return MenuItem.fromJson(data['item'] as Map<String, dynamic>);
  }

  Future<List<MenuItem>> resetDemoMenu() async {
    final data = await _request('POST', '/api/menu/reset-demo');
    final items = (data['items'] as List<dynamic>?) ?? const [];
    return items
        .map((json) => MenuItem.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<List<CafeOrder>> fetchOrders() async {
    final data = await _request('GET', '/api/orders');
    final orders = (data['orders'] as List<dynamic>?) ?? const [];
    return orders
        .map((json) => CafeOrder.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<CafeOrder> placeOrder({
    required String customerName,
    required String pickupTime,
    required String pickupTimestamp,
    required String notes,
    required List<Map<String, int>> items,
  }) async {
    final data = await _request(
      'POST',
      '/api/orders',
      body: {
        'customerName': customerName,
        'pickupTime': pickupTime,
        'pickupTimestamp': pickupTimestamp,
        'notes': notes,
        'items': items,
      },
    );
    return CafeOrder.fromJson(data['order'] as Map<String, dynamic>);
  }

  Future<CafeOrder> updateOrderStatus(int orderId, String status) async {
    final data = await _request(
      'PATCH',
      '/api/orders/$orderId/status',
      body: {'status': status},
    );
    return CafeOrder.fromJson(data['order'] as Map<String, dynamic>);
  }

  Future<bool> getFaultStatus() async {
    final data = await _request('GET', '/api/system/fault');
    return data['simulatedOutage'] as bool? ?? false;
  }

  Future<bool> setFaultStatus(bool enabled) async {
    final data = await _request(
      'POST',
      '/api/system/fault',
      body: {'enabled': enabled},
    );
    return data['simulatedOutage'] as bool? ?? false;
  }
}
