/* Blog And repeatable page */

// Local full-dataset builds can include drafts (e.g. to preview legacy
// content); production builds keep the default published-only behaviour.
const includeDrafts = import.meta.env.PUBLIC_SANITY_INCLUDE_DRAFTS === "true";
const draftFilter = includeDrafts ? "" : "  && !(_id in path('drafts.**'))";

export const getAllLandings = (type, data) => {
    return `*[_type == 'landing'${draftFilter}]{
        ..., 
        content[] {
            ...,
            "products": [...(products[_type == "reference"][]->), ...(products[_type != "reference"][])],
        },
    }`;
}


export const getAllArticles = (type, data) => {
    return `*[_type == 'article'${draftFilter}]`
};

export const getAllProjects = (type, data) => {
    return `*[_type == 'project'${draftFilter}]`;
}

export const getAllProducts = (type, data) => {
    return `*[_type == 'products'${draftFilter}]`;
}

export const getDocumentById = (id) => {
    return `*[_id == "${id}"][0]`
}
///////////////////////////