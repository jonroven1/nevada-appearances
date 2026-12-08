import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = AppBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Keeps the web view to vertical scrolling. The site also blocks sideways
/// overflow in CSS (html.native-app); this covers app builds where content
/// still ends up wider than the screen. Pinch-zoomed pages can still pan, and
/// elements with their own overflow-x scrolling are separate scroll views.
///
/// Also adds native pull-to-refresh: pulling down past the top of the page
/// shows the system spinner and reloads the current page.
///
/// The page runs edge to edge (ios.contentInset "never"); the site pads its
/// header and tab bar by env(safe-area-inset-*).
final class AppBridgeViewController: CAPBridgeViewController {
    private var horizontalLock: NSKeyValueObservation?
    private let statusBarBackdrop = UIView()
    private let pageRefreshControl = SafeAreaRefreshControl()
    private var loadingObservation: NSKeyValueObservation?
    private var refreshTimeout: DispatchWorkItem?
    private static let refreshTimeoutSeconds: TimeInterval = 15

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let webView = webView else { return }
        let scrollView = webView.scrollView
        scrollView.alwaysBounceHorizontal = false
        scrollView.showsHorizontalScrollIndicator = false
        scrollView.isDirectionalLockEnabled = true
        horizontalLock = scrollView.observe(\.contentOffset, options: [.new]) { [weak self] scrollView, _ in
            if scrollView.contentOffset.y < 0 {
                self?.keepRefreshControlInFront(of: scrollView)
            }
            guard scrollView.zoomScale <= scrollView.minimumZoomScale + 0.01 else { return }
            let restingX = -scrollView.adjustedContentInset.left
            if abs(scrollView.contentOffset.x - restingX) > 0.5 {
                scrollView.contentOffset.x = restingX
            }
        }
        installStatusBarBackdrop(on: webView)
        installPullToRefresh(on: webView)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let topInset = view.safeAreaInsets.top
        statusBarBackdrop.frame = CGRect(x: 0, y: 0, width: view.bounds.width, height: topInset)
        pageRefreshControl.spinnerOffset = topInset
    }

    // MARK: - Status bar

    /// Scrolled content would otherwise show through behind the clock; at the
    /// top of the page this matches the header's white status-bar padding.
    /// A frame (not Auto Layout) so the web view's own layout is left alone.
    private func installStatusBarBackdrop(on webView: WKWebView) {
        statusBarBackdrop.backgroundColor = .white
        statusBarBackdrop.isUserInteractionEnabled = false
        webView.addSubview(statusBarBackdrop)
    }

    // MARK: - Pull to refresh

    private func installPullToRefresh(on webView: WKWebView) {
        pageRefreshControl.addTarget(self, action: #selector(pullToRefreshTriggered), for: .valueChanged)
        pageRefreshControl.tintColor = UIColor(red: 0x24 / 255, green: 0x3b / 255, blue: 0x53 / 255, alpha: 1)
        // Capacitor turns bouncing off when it creates the web view; without the
        // top overscroll the refresh control can never be pulled into view.
        webView.scrollView.bounces = true
        // Short pages don't scroll, so without this they can't be pulled down.
        webView.scrollView.alwaysBounceVertical = true
        webView.scrollView.refreshControl = pageRefreshControl
        // isLoading turning false covers didFinish, didFail and
        // didFailProvisionalNavigation without replacing Capacitor's
        // navigationDelegate (WebViewDelegationHandler).
        loadingObservation = webView.observe(\.isLoading, options: [.new]) { [weak self] webView, _ in
            guard !webView.isLoading else { return }
            DispatchQueue.main.async { self?.finishRefreshing() }
        }
    }

    /// UIKit puts the refresh control behind the page; the shifted spinner
    /// sits over the header's status-bar padding, so it has to be in front.
    private func keepRefreshControlInFront(of scrollView: UIScrollView) {
        if scrollView.subviews.last !== pageRefreshControl {
            scrollView.bringSubviewToFront(pageRefreshControl)
        }
    }

    @objc private func pullToRefreshTriggered() {
        refreshTimeout?.cancel()
        let timeout = DispatchWorkItem { [weak self] in self?.finishRefreshing() }
        refreshTimeout = timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.refreshTimeoutSeconds, execute: timeout)

        guard let webView = webView else { return finishRefreshing() }
        if webView.url != nil, webView.reload() != nil { return }
        // Nothing loaded yet (or reload refused): start over at the app's start URL.
        if let startURL = bridge?.config.appStartServerURL, webView.load(URLRequest(url: startURL)) != nil {
            return
        }
        finishRefreshing()
    }

    private func finishRefreshing() {
        refreshTimeout?.cancel()
        refreshTimeout = nil
        if pageRefreshControl.isRefreshing {
            pageRefreshControl.endRefreshing()
        }
    }
}

/// With an edge-to-edge scroll view UIKit draws the refresh spinner at the very
/// top of the screen, behind the status bar / Dynamic Island while refreshing.
/// Shift its contents down by the top safe-area inset.
private final class SafeAreaRefreshControl: UIRefreshControl {
    var spinnerOffset: CGFloat = 0 {
        didSet { if spinnerOffset != oldValue { setNeedsLayout() } }
    }

    override init() {
        super.init()
        clipsToBounds = false
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        clipsToBounds = false
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let shift = CGAffineTransform(translationX: 0, y: spinnerOffset)
        for subview in subviews where subview.transform != shift {
            subview.transform = shift
        }
    }
}
