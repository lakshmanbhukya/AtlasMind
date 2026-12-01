import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import InsightDashboard from '../components/InsightDashboard';
import { fetchSharedDashboardPin } from '../services/api';
import { Database, Loader2 } from 'lucide-react';

export default function SharedDashboardPage() {
    const { id } = useParams();
    return <SharedDashboard key={id} id={id} />;
}

function SharedDashboard({ id }) {
    const [view, setView] = useState({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        async function loadPin() {
            try {
                const response = await fetchSharedDashboardPin(id, controller.signal);
                if (controller.signal.aborted) return;
                setView(response?.data
                    ? { status: 'ready', pin: response.data }
                    : { status: 'error' });
            } catch (err) {
                if (controller.signal.aborted) return;
                setView({ status: err.response?.status === 404 ? 'unavailable' : 'error' });
            }
        }
        loadPin();
        return () => controller.abort();
    }, [id, attempt]);

    if (view.status === 'loading') {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-[#0a0e14]">
                <div className="flex flex-col items-center gap-4 text-blue-500">
                    <Loader2 size={32} className="animate-spin" />
                    <p className="text-sm text-gray-400">Loading shared dashboard...</p>
                </div>
            </div>
        );
    }

    if (view.status !== 'ready') {
        const unavailable = view.status === 'unavailable';
        return (
            <div className="flex h-screen w-full items-center justify-center bg-[#0a0e14]">
                <div className="bg-[#151b24] border border-[#2d3748] rounded-lg p-8 max-w-md w-full text-center">
                    <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Database size={24} />
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">
                        {unavailable ? 'Dashboard link unavailable' : 'Couldn’t load shared dashboard'}
                    </h2>
                    <p role="alert" className="text-gray-400 text-sm">
                        {unavailable ? 'The widget may have been deleted or its public link revoked.' : 'Please try again.'}
                    </p>
                    {!unavailable && (
                        <button
                            type="button"
                            className="mt-4 rounded-md border border-gray-500 px-4 py-2 text-sm text-white"
                            onClick={() => {
                                setView({ status: 'loading' });
                                setAttempt((previous) => previous + 1);
                            }}
                        >
                            Retry
                        </button>
                    )}
                </div>
            </div>
        );
    }

    const { pin } = view;
    return (
        <div className="min-h-screen bg-[#0a0e14] text-white flex flex-col p-4 md:p-8 grid-bg-dashboard">
            <header className="mb-6 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
                    <Database size={16} className="text-white" />
                </div>
                <div>
                    <h1 className="text-lg font-bold">AtlasMind Shared View</h1>
                    <p className="text-xs text-gray-400">Public Dashboard Widget</p>
                </div>
            </header>
            
            <main className="flex-1 max-w-5xl w-full mx-auto flex flex-col">
                <InsightDashboard
                    data={pin.results}
                    type={pin.chartType || 'bar'}
                    title={pin.name || 'Shared Visualization'}
                    hideActions
                />
            </main>
        </div>
    );
}
