import { useEffect, useState } from 'react';
import { FiFilter } from 'react-icons/fi';
import CourseCard from '../components/course/CourseCard';
import { courses } from '../data/courses';
import { courseAPI } from '../services/api';

const Courses = () => {
  const [catalog, setCatalog] = useState(courses);
  const [catalogError, setCatalogError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    courseAPI.list()
      .then(({ data }) => {
        const apiCourses = (data.courses || []).map((course) => ({
          ...course,
          id: course.slug,
          lessons: course.totalLessons ?? course.lessons?.length ?? 0,
          icon: course.icon || '📚',
        }));
        const apiKeys = new Set(apiCourses.flatMap((course) => [
          String(course.slug || course.id).toLowerCase(),
          String(course.title || '').toLowerCase(),
        ]));
        const catalogFallbacks = courses
          .filter((course) => !apiKeys.has(course.id.toLowerCase()) && !apiKeys.has(course.title.toLowerCase()))
          .map((course) => ({ ...course, hasAccess: true }));
        setCatalog([...apiCourses, ...catalogFallbacks]);
        setCatalogError('');
      })
      .catch((requestError) => {
        console.error('Unable to load the full course catalog:', requestError);
        setCatalogError('Live course data is unavailable. Showing the saved course catalog.');
      });
  }, []);

  // Get unique categories and levels
  const categories = ['all', ...new Set(catalog.map(c => c.category))];
  const levels = ['all', ...new Set(catalog.map(c => c.level))];

  // Filter courses
  const filteredCourses = catalog.filter(course => {
    const categoryMatch = selectedCategory === 'all' || course.category === selectedCategory;
    const levelMatch = selectedLevel === 'all' || course.level === selectedLevel;
    const searchMatch = 
      course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(course.description || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    return categoryMatch && levelMatch && searchMatch;
  });

  const formatCategoryName = (cat) => {
    return cat.charAt(0).toUpperCase() + cat.slice(1);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <section className="bg-white border-b border-gray-200 py-8">
        <div className="container-custom">
          <h1 className="text-4xl font-bold text-gray-900 mb-3">
            Explore Courses
          </h1>
          <p className="text-xl text-gray-600">
            Choose from {catalog.length} courses and start learning today
          </p>
          {catalogError && <p role="status" className="mt-2 text-sm text-amber-700">{catalogError}</p>}
        </div>
      </section>

      {/* Main Content */}
      <div className="container-custom py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar Filters */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-20">
              <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                <FiFilter size={20} />
                Filters
              </h2>

              {/* Search */}
              <div className="mb-8">
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase">
                  Search
                </h3>
                <input
                  type="text"
                  placeholder="Search courses..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>

              {/* Category Filter */}
              <div className="mb-8">
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase">
                  Category
                </h3>
                <div className="space-y-2">
                  {categories.map((category) => (
                    <label key={category} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                      <input
                        type="radio"
                        name="category"
                        value={category}
                        checked={selectedCategory === category}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">
                        {formatCategoryName(category)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Level Filter */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase">
                  Level
                </h3>
                <div className="space-y-2">
                  {levels.map((level) => (
                    <label key={level} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                      <input
                        type="radio"
                        name="level"
                        value={level}
                        checked={selectedLevel === level}
                        onChange={(e) => setSelectedLevel(e.target.value)}
                        className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">
                        {level === 'all' ? 'All Levels' : level}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Clear Filters */}
              <button
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedLevel('all');
                  setSearchTerm('');
                }}
                className="w-full mt-8 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Clear All Filters
              </button>
            </div>
          </div>

          {/* Courses Grid */}
          <div className="lg:col-span-3">
            {filteredCourses.length > 0 ? (
              <div>
                <p className="text-gray-600 mb-6 font-medium">
                  Showing {filteredCourses.length} course{filteredCourses.length !== 1 ? 's' : ''}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                  {filteredCourses.map((course) => (
                    <CourseCard key={course.id} course={course} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-md p-12 text-center">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">
                  No Courses Found
                </h3>
                <p className="text-gray-600 mb-6">
                  Try adjusting your filters or search term to find what you're looking for.
                </p>
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedLevel('all');
                    setSearchTerm('');
                  }}
                  className="px-6 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Courses;
